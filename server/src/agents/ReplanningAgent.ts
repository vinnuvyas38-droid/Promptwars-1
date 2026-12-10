import { Alert, DisasterZone, Order, ReliefCenter, Supplier, Vehicle } from '../models';
import { emitEvent } from '../realtime/socket';
import { evaluateRouteRisk, planSafestRoute } from '../services/routingService';
import { AgentContext, AgentResult, IAgent, recordAgentDecision, setAgentRunning } from './types';

export interface ReplanningOutput {
  reroutedOrders: number;
  reassignedVehicles: number;
}

/**
 * Detects blocked vehicles or hazard-overlapping routes and autonomously reroutes or reassigns active orders.
 */
export class ReplanningAgent implements IAgent<AgentContext, ReplanningOutput> {
  readonly name = 'ReplanningAgent';

  async run(context: AgentContext): Promise<AgentResult<ReplanningOutput>> {
    const start = Date.now();
    setAgentRunning(this.name);

    const [activeZones, activeOrders, blockedVehicles] = await Promise.all([
      DisasterZone.find({ active: true }),
      Order.find({ status: { $in: ['dispatched', 'in_transit', 'approved'] } }),
      Vehicle.find({ status: 'blocked' }),
    ]);

    let reroutedOrders = 0;
    let reassignedVehicles = 0;
    const actionsLog: string[] = [];

    // 1. Reassign orders whose vehicle is blocked
    for (const blocked of blockedVehicles) {
      if (!blocked.assignedOrderId) continue;
      const order = await Order.findById(blocked.assignedOrderId);
      if (!order || order.status === 'delivered') continue;

      const idleReplacement = await Vehicle.findOne({ status: 'idle' }).sort({ canCrossFlood: -1, fuelLevel: -1 });
      if (idleReplacement) {
        const [supplier, center] = await Promise.all([
          Supplier.findById(order.supplierId),
          ReliefCenter.findById(order.destinationCenterId),
        ]);

        if (supplier && center) {
          const plan = await planSafestRoute(
            supplier.location.coordinates,
            center.location.coordinates,
            activeZones,
            idleReplacement.canCrossFlood
          );
          order.route = {
            geometry: { type: 'LineString', coordinates: plan.best.coordinates },
            distanceKm: plan.best.distanceKm,
            etaMin: plan.best.etaMin,
            riskScore: plan.best.riskScore,
            avoidedZones: [],
          };
        }

        order.vehicleId = idleReplacement._id;
        order.status = 'rerouted';
        order.timeline.push({
          status: 'rerouted',
          time: new Date(),
          note: `Reassigned from blocked ${blocked.vehicleId} to ${idleReplacement.vehicleId} by ReplanningAgent`,
        });
        await order.save();

        idleReplacement.status = 'enroute';
        idleReplacement.assignedOrderId = order._id;
        await idleReplacement.save();

        blocked.assignedOrderId = null;
        await blocked.save();

        reassignedVehicles++;
        reroutedOrders++;
        actionsLog.push(`${order.orderNumber}: ${blocked.vehicleId} -> ${idleReplacement.vehicleId}`);

        const populated = await Order.findById(order._id)
          .populate('supplierId', 'name type district location')
          .populate('destinationCenterId', 'name type district location')
          .populate('vehicleId', 'vehicleId type status currentLocation driverName');
        emitEvent('order:updated', populated);

        const alert = await Alert.create({
          type: 'reroute',
          severity: 'high',
          message: `ReplanningAgent reassigned ${order.orderNumber} from blocked ${blocked.vehicleId} to ${idleReplacement.vehicleId}.`,
          relatedId: String(order._id),
        });
        emitEvent('alert:new', alert);
      }
    }

    // 2. Check active in-transit routes against newly activated disaster zones
    for (const order of activeOrders) {
      const coords = (order.route?.geometry?.coordinates ?? []) as [number, number][];
      if (coords.length < 2) continue;

      const vehicle = order.vehicleId ? await Vehicle.findById(order.vehicleId) : null;
      const evalRes = evaluateRouteRisk(coords, activeZones, Boolean(vehicle?.canCrossFlood));

      if (evalRes.intersectedZones.length > 0 && evalRes.riskScore > order.route.riskScore + 15) {
        const from = (vehicle?.currentLocation?.coordinates ?? coords[0]) as [number, number];
        const to = coords[coords.length - 1];
        const plan = await planSafestRoute(from, to, activeZones, Boolean(vehicle?.canCrossFlood));

        if (plan.best.riskScore < evalRes.riskScore) {
          order.route = {
            geometry: { type: 'LineString', coordinates: plan.best.coordinates },
            distanceKm: plan.best.distanceKm,
            etaMin: plan.best.etaMin,
            riskScore: plan.best.riskScore,
            avoidedZones: [],
          };
          order.status = 'rerouted';
          order.timeline.push({
            status: 'rerouted',
            time: new Date(),
            note: `Detoured around active disaster zone (risk ${evalRes.riskScore} -> ${plan.best.riskScore})`,
          });
          await order.save();
          reroutedOrders++;
          actionsLog.push(`${order.orderNumber} detoured (risk ${evalRes.riskScore}->${plan.best.riskScore})`);

          const populated = await Order.findById(order._id)
            .populate('supplierId', 'name type district location')
            .populate('destinationCenterId', 'name type district location')
            .populate('vehicleId', 'vehicleId type status currentLocation driverName');
          emitEvent('order:updated', populated);
        }
      }
    }

    const reasoning =
      reroutedOrders > 0
        ? `Detected hazard overlap / blocked units across ${activeOrders.length} active orders. Executed ${reroutedOrders} autonomous reroute(s) and ${reassignedVehicles} vehicle reassignment(s): ${actionsLog.join('; ')}.`
        : `Audited ${activeOrders.length} active orders against ${activeZones.length} active disaster zones and ${blockedVehicles.length} blocked unit(s); all active routes remain feasible.`;

    return recordAgentDecision({
      agent: this.name,
      action: reroutedOrders > 0 ? 'REROUTE_AND_REASSIGN' : 'ROUTES_HEALTHY',
      success: true,
      confidence: 0.93,
      reasoning,
      inputSummary: `${activeOrders.length} active orders, ${activeZones.length} zones, ${blockedVehicles.length} blocked (${context.trigger})`,
      outputSummary: `${reroutedOrders} rerouted, ${reassignedVehicles} reassigned`,
      durationMs: Date.now() - start,
      data: { reroutedOrders, reassignedVehicles },
    });
  }
}

export const replanningAgent = new ReplanningAgent();

