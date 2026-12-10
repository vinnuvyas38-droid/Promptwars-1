import { Alert, Order, ReliefCenter, Vehicle } from '../models';
import { emitEvent } from '../realtime/socket';
import { haversineDistanceKm } from '../utils/geo';
import { AgentContext, AgentResult, IAgent, recordAgentDecision } from './types';

export interface FleetTrackerOutput {
  movedVehicles: number;
  completedDeliveries: number;
  blockedVehicles: number;
}

const vehicleProgressMap = new Map<string, number>();

function computeBearingDeg(from: [number, number], to: [number, number]): number {
  const dLng = ((to[0] - from[0]) * Math.PI) / 180;
  const lat1 = (from[1] * Math.PI) / 180;
  const lat2 = (to[1] * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((brng + 360) % 360);
}

function interpolateAlongPath(coords: number[][], progress: number): { point: [number, number]; heading: number } {
  if (coords.length === 0) return { point: [77.5946, 12.9716], heading: 0 };
  if (coords.length === 1) return { point: [coords[0][0], coords[0][1]], heading: 0 };

  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (coords.length - 1);
  const idx = Math.min(coords.length - 2, Math.floor(scaled));
  const t = scaled - idx;

  const a = coords[idx] as [number, number];
  const b = coords[idx + 1] as [number, number];

  const lng = Number((a[0] + (b[0] - a[0]) * t).toFixed(6));
  const lat = Number((a[1] + (b[1] - a[1]) * t).toFixed(6));

  return {
    point: [lng, lat],
    heading: computeBearingDeg(a, b),
  };
}

/**
 * Simulates and tracks live GPS vehicle progression along assigned routes and flags blocked units.
 */
export class FleetTrackerAgent implements IAgent<AgentContext, FleetTrackerOutput> {
  readonly name = 'FleetTrackerAgent';
  private lastEmitAt = 0;

  async tickSimulator(): Promise<FleetTrackerOutput> {
    const activeVehicles = await Vehicle.find({
      status: { $in: ['enroute', 'assigned'] },
      assignedOrderId: { $ne: null },
    });

    if (activeVehicles.length === 0) {
      const blockedVehicles = await Vehicle.countDocuments({ status: 'blocked' });
      return { movedVehicles: 0, completedDeliveries: 0, blockedVehicles };
    }

    // Batch-fetch all assigned orders in a single query (eliminates N+1)
    const orderIds = activeVehicles.map((v) => v.assignedOrderId).filter(Boolean);
    const orders = await Order.find({ _id: { $in: orderIds } });
    const orderMap = new Map(orders.map((o) => [String(o._id), o]));

    let movedVehicles = 0;
    let completedDeliveries = 0;
    const vehicleBulkOps: Parameters<typeof Vehicle.bulkWrite>[0] = [];
    const batchPositions: Array<Record<string, unknown>> = [];

    for (const vehicle of activeVehicles) {
      const order = orderMap.get(String(vehicle.assignedOrderId));
      if (!order || !order.route?.geometry?.coordinates || order.route.geometry.coordinates.length < 2) {
        continue;
      }

      if (vehicle.status === 'assigned') {
        vehicle.status = 'enroute';
        if (order.status === 'dispatched' || order.status === 'approved') {
          order.status = 'in_transit';
          order.timeline.push({
            status: 'in_transit',
            time: new Date(),
            note: `${vehicle.vehicleId} departed depot and is en route`,
          });
          await order.save();
          emitEvent('order:updated', order);
        }
      }

      const key = String(vehicle._id);
      let progress = vehicleProgressMap.get(key);
      if (progress === undefined) {
        const dest = order.route.geometry.coordinates[order.route.geometry.coordinates.length - 1];
        const start = order.route.geometry.coordinates[0];
        const totalDist = Math.max(0.5, haversineDistanceKm(start[0], start[1], dest[0], dest[1]));
        const remDist = haversineDistanceKm(
          vehicle.currentLocation.coordinates[0],
          vehicle.currentLocation.coordinates[1],
          dest[0],
          dest[1]
        );
        progress = Math.max(0.1, Math.min(0.85, 1 - remDist / totalDist));
      }

      const step = vehicle.type === 'drone' ? 0.12 : vehicle.type === 'boat' ? 0.07 : 0.08;
      progress = Math.min(1, progress + step);
      vehicleProgressMap.set(key, progress);

      const { point, heading } = interpolateAlongPath(order.route.geometry.coordinates, progress);
      vehicle.currentLocation = { type: 'Point', coordinates: point };
      vehicle.heading = heading;
      vehicle.speedKmh = vehicle.type === 'drone' ? 58 : vehicle.type === 'boat' ? 20 : 38;
      vehicle.fuelLevel = Math.max(8, Number((vehicle.fuelLevel - 0.35).toFixed(1)));
      vehicle.lastUpdated = new Date();

      if (progress >= 1) {
        vehicle.status = 'idle';
        vehicle.speedKmh = 0;
        vehicle.assignedOrderId = null;
        vehicleProgressMap.delete(key);

        order.status = 'delivered';
        order.timeline.push({
          status: 'delivered',
          time: new Date(),
          note: `Delivered safely by ${vehicle.vehicleId} (${vehicle.driverName})`,
        });
        await order.save();

        const center = await ReliefCenter.findById(order.destinationCenterId);
        if (center) {
          for (const deliveredItem of order.items) {
            const need = center.needs.find((n) => n.item.toLowerCase() === deliveredItem.item.toLowerCase());
            if (need) {
              need.quantityReceived = Math.min(need.quantityNeeded, need.quantityReceived + deliveredItem.quantity);
            }
          }
          await center.save();
        }

        completedDeliveries++;
        emitEvent('order:updated', order);
        const alert = await Alert.create({
          type: 'order_delivered',
          severity: 'low',
          message: `${order.orderNumber} delivered by ${vehicle.vehicleId}.`,
          relatedId: String(order._id),
        });
        emitEvent('alert:new', alert);
      }

      vehicleBulkOps.push({
        updateOne: {
          filter: { _id: vehicle._id },
          update: {
            $set: {
              currentLocation: vehicle.currentLocation,
              heading: vehicle.heading,
              speedKmh: vehicle.speedKmh,
              fuelLevel: vehicle.fuelLevel,
              status: vehicle.status,
              assignedOrderId: vehicle.assignedOrderId,
              lastUpdated: vehicle.lastUpdated,
            },
          },
        },
      });

      batchPositions.push({
        _id: vehicle._id,
        vehicleId: vehicle.vehicleId,
        type: vehicle.type,
        status: vehicle.status,
        currentLocation: vehicle.currentLocation,
        speedKmh: vehicle.speedKmh,
        heading: vehicle.heading,
        fuelLevel: vehicle.fuelLevel,
        assignedOrderId: vehicle.assignedOrderId,
        lastUpdated: vehicle.lastUpdated,
      });
      movedVehicles++;
    }

    if (vehicleBulkOps.length > 0) {
      await Vehicle.bulkWrite(vehicleBulkOps);
    }

    // Throttle & batch Socket.IO emissions (at most once per 1800ms)
    const now = Date.now();
    if (batchPositions.length > 0 && now - this.lastEmitAt >= 1800) {
      this.lastEmitAt = now;
      emitEvent('vehicle:batch', batchPositions);
    }

    const blockedVehicles = await Vehicle.countDocuments({ status: 'blocked' });
    return { movedVehicles, completedDeliveries, blockedVehicles };
  }

  async run(context: AgentContext): Promise<AgentResult<FleetTrackerOutput>> {
    const start = Date.now();
    const result = await this.tickSimulator();
    const blockedCount = result.blockedVehicles;

    return recordAgentDecision({
      agent: this.name,
      action: blockedCount > 0 ? 'FLAG_BLOCKED_VEHICLES' : 'TRACK_FLEET_TELEMETRY',
      success: true,
      confidence: 0.97,
      reasoning:
        blockedCount > 0
          ? `Tracked ${result.movedVehicles} active vehicles (${result.completedDeliveries} deliveries completed). Detected ${blockedCount} blocked vehicle(s) requiring ReplanningAgent intervention.`
          : `All ${result.movedVehicles} active vehicles reporting healthy GPS telemetry; ${result.completedDeliveries} order(s) arrived on schedule.`,
      inputSummary: `Active fleet telemetry scan (${context.trigger})`,
      outputSummary: `Moved ${result.movedVehicles}, delivered ${result.completedDeliveries}, blocked ${blockedCount}`,
      durationMs: Date.now() - start,
      data: result,
    });
  }
}

export const fleetTrackerAgent = new FleetTrackerAgent();
