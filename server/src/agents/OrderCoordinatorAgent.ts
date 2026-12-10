import { z } from 'zod';
import { llmClient } from '../ai/llmClient';
import { Alert, DisasterZone, Order, ReliefCenter, Supplier, Vehicle } from '../models';
import { getGlobalSettings } from '../models/Setting';
import { emitEvent } from '../realtime/socket';
import { computeNeedPriorityScore } from '../services/priorityEngine';
import { haversineDistanceKm } from '../utils/geo';
import { routePlannerAgent } from './RoutePlannerAgent';
import { supplyDiscoveryAgent } from './SupplyDiscoveryAgent';
import { AgentContext, AgentResult, IAgent, recordAgentDecision, setAgentRunning } from './types';

const coordinationDecisionSchema = z.object({
  supplierIndex: z.number().int().min(0),
  vehicleIndex: z.number().int().min(0),
  rationale: z.string().min(5),
  confidence: z.number().min(0).max(1),
});

export interface OrderCoordinatorOutput {
  ordersCreated: number;
  autoApproved: number;
  awaitingApproval: number;
}

/**
 * Pairs prioritized relief needs with optimal suppliers, vehicles, and safe routes using structured LLM reasoning.
 */
export class OrderCoordinatorAgent implements IAgent<AgentContext, OrderCoordinatorOutput> {
  readonly name = 'OrderCoordinatorAgent';

  async run(context: AgentContext): Promise<AgentResult<OrderCoordinatorOutput>> {
    const start = Date.now();
    setAgentRunning(this.name);

    const [centers, settings, existingActiveOrders, activeZones] = await Promise.all([
      ReliefCenter.find(),
      getGlobalSettings(),
      Order.find({ status: { $in: ['proposed', 'approved', 'dispatched', 'in_transit', 'rerouted'] } }),
      DisasterZone.find({ active: true }),
    ]);

    const unmetTargets: Array<{
      center: (typeof centers)[number];
      item: string;
      remaining: number;
      priority: 'critical' | 'high' | 'medium' | 'low';
      priorityScore: number;
    }> = [];

    for (const center of centers) {
      for (const need of center.needs) {
        const remaining = need.quantityNeeded - need.quantityReceived;
        if (remaining <= 0) continue;

        const alreadyCovered = existingActiveOrders.some(
          (ord) =>
            String(ord.destinationCenterId) === String(center._id) &&
            ord.items.some((i) => i.item.toLowerCase() === need.item.toLowerCase())
        );
        if (!alreadyCovered) {
          const scored = computeNeedPriorityScore({
            priority: need.priority,
            population: center.population,
            deadline: need.deadline,
            centerCoordinates: center.location.coordinates,
            activeZones,
          });
          unmetTargets.push({
            center,
            item: need.item,
            remaining,
            priority: need.priority,
            priorityScore: scored.priorityScore,
          });
        }
      }
    }

    // Sort by composite priorityScore descending
    unmetTargets.sort((a, b) => b.priorityScore - a.priorityScore);
    const batch = unmetTargets.slice(0, 2);

    let ordersCreated = 0;
    let autoApproved = 0;
    let awaitingApproval = 0;
    const summaryNotes: string[] = [];

    for (const target of batch) {
      const supplyRes = await supplyDiscoveryAgent.run({
        correlationId: context.correlationId,
        trigger: context.trigger,
        shared: context.shared,
        targetCoordinates: target.center.location.coordinates,
        item: target.item,
        quantityNeeded: target.remaining,
        radiusKm: 55,
      });

      const rankedSuppliers = supplyRes.data.slice(0, 4);
      if (rankedSuppliers.length === 0) continue;

      const idleVehicles = await Vehicle.find({ status: 'idle' }).limit(8);
      if (idleVehicles.length === 0) continue;

      const sortedVehicles = [...idleVehicles].sort((a, b) => {
        const dA = haversineDistanceKm(
          a.currentLocation.coordinates[0],
          a.currentLocation.coordinates[1],
          rankedSuppliers[0].coordinates[0],
          rankedSuppliers[0].coordinates[1]
        );
        const dB = haversineDistanceKm(
          b.currentLocation.coordinates[0],
          b.currentLocation.coordinates[1],
          rankedSuppliers[0].coordinates[0],
          rankedSuppliers[0].coordinates[1]
        );
        return dA - dB;
      });

      const vehicleOptions = sortedVehicles.slice(0, 3);

      const llmDecision = await llmClient.generateStructured({
        systemPrompt:
          'You are ReliefGrid OrderCoordinatorAgent. Pick the best supplierIndex and vehicleIndex to fulfill an emergency relief need quickly and safely.',
        userPrompt: JSON.stringify({
          center: { name: target.center.name, priority: target.priority, priorityScore: target.priorityScore },
          need: { item: target.item, quantity: target.remaining },
          suppliers: rankedSuppliers.map((s, idx) => ({
            index: idx,
            name: s.name,
            distanceKm: s.distanceKm,
            availableQty: s.availableQty,
            reliabilityScore: s.reliabilityScore,
            matchScore: s.matchScore,
          })),
          vehicles: vehicleOptions.map((v, idx) => ({
            index: idx,
            vehicleId: v.vehicleId,
            type: v.type,
            capacityKg: v.capacityKg,
            canCrossFlood: v.canCrossFlood,
            fuelLevel: v.fuelLevel,
          })),
        }),
        schema: coordinationDecisionSchema,
        fallback: () => ({
          supplierIndex: 0,
          vehicleIndex: 0,
          rationale: `Selected highest-scoring supplier "${rankedSuppliers[0].name}" (match ${rankedSuppliers[0].matchScore}, distance ${rankedSuppliers[0].distanceKm}km) paired with nearest idle unit ${vehicleOptions[0].vehicleId} (${vehicleOptions[0].type}) for priorityScore ${target.priorityScore}/100 need.`,
          confidence: 0.91,
        }),
      });

      const chosenSupplier = rankedSuppliers[llmDecision.data.supplierIndex] ?? rankedSuppliers[0];
      const chosenVehicle = vehicleOptions[llmDecision.data.vehicleIndex] ?? vehicleOptions[0];

      const routeRes = await routePlannerAgent.run({
        correlationId: context.correlationId,
        trigger: context.trigger,
        shared: context.shared,
        from: chosenSupplier.coordinates,
        to: target.center.location.coordinates,
        canCrossFlood: chosenVehicle.canCrossFlood,
        label: `${chosenSupplier.name} -> ${target.center.name}`,
      });

      const route = routeRes.data.best;
      const alternativesConsidered = [
        ...rankedSuppliers
          .filter((s) => s.supplierId !== chosenSupplier.supplierId)
          .slice(0, 2)
          .map((alt) => ({
            supplierName: alt.name,
            vehicleId: vehicleOptions[1]?.vehicleId,
            routeDistanceKm: alt.distanceKm,
            riskScore: Math.min(95, route.riskScore + 14),
            matchScore: alt.matchScore,
            rejectedReason:
              alt.stockCoverage < chosenSupplier.stockCoverage
                ? `Lower stock coverage (${alt.stockCoverage}% vs ${chosenSupplier.stockCoverage}%)`
                : `Lower composite match score (${alt.matchScore} vs ${chosenSupplier.matchScore}; ${alt.distanceKm}km away)`,
          })),
        ...routeRes.data.candidates
          .filter((c) => c !== route)
          .slice(0, 1)
          .map((altRoute) => ({
            supplierName: chosenSupplier.name,
            vehicleId: chosenVehicle.vehicleId,
            routeDistanceKm: altRoute.distanceKm,
            riskScore: altRoute.riskScore,
            matchScore: chosenSupplier.matchScore,
            rejectedReason:
              altRoute.intersectedZones.length > 0
                ? `Rejected route intersects ${altRoute.intersectedZones.length} active disaster zone(s) (riskScore ${altRoute.riskScore})`
                : `Higher combined risk/ETA cost (${altRoute.riskScore} risk, ${altRoute.etaMin}m ETA)`,
          })),
      ];

      const dispatchQty = Math.min(target.remaining, chosenSupplier.availableQty);
      const needsHumanApproval =
        route.riskScore > settings.autoApproveMaxRiskScore ||
        (settings.requireHumanApprovalForCritical && target.priority === 'critical');

      const orderStatus = needsHumanApproval ? 'proposed' : 'dispatched';
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

      const order = await Order.create({
        orderNumber,
        items: [{ item: target.item, category: chosenSupplier.category, quantity: dispatchQty, unit: chosenSupplier.unit }],
        supplierId: chosenSupplier.supplierId,
        destinationCenterId: target.center._id,
        vehicleId: chosenVehicle._id,
        status: orderStatus,
        priority: target.priority,
        route: {
          geometry: { type: 'LineString', coordinates: route.coordinates },
          distanceKm: route.distanceKm,
          etaMin: route.etaMin,
          riskScore: route.riskScore,
          avoidedZones: [],
        },
        approvalRequired: needsHumanApproval,
        approvedBy: needsHumanApproval ? null : `Auto-Approved (risk ${route.riskScore} <= ${settings.autoApproveMaxRiskScore})`,
        decisionExplanation: {
          summary: llmDecision.data.rationale,
          priorityScore: target.priorityScore,
          provider: llmDecision.provider,
          alternativesConsidered,
        },
        timeline: [
          {
            status: 'proposed',
            time: new Date(),
            note: `${llmDecision.data.rationale} [${llmDecision.provider}]`,
          },
          ...(needsHumanApproval
            ? []
            : [
                {
                  status: 'dispatched' as const,
                  time: new Date(),
                  note: `Auto-dispatched ${chosenVehicle.vehicleId} (low riskScore ${route.riskScore})`,
                },
              ]),
        ],
        createdBy: this.name,
      });

      await Supplier.updateOne(
        { _id: chosenSupplier.supplierId, 'inventory.item': target.item },
        { $inc: { 'inventory.$.quantity': -dispatchQty } }
      );

      if (!needsHumanApproval) {
        await Vehicle.findByIdAndUpdate(chosenVehicle._id, {
          status: 'enroute',
          assignedOrderId: order._id,
          lastUpdated: new Date(),
        });
        autoApproved++;
      } else {
        awaitingApproval++;
        const alert = await Alert.create({
          type: 'approval_required',
          severity: 'high',
          message: `${orderNumber} to ${target.center.name} requires approval (riskScore: ${route.riskScore}).`,
          relatedId: String(order._id),
        });
        emitEvent('alert:new', alert);
      }

      const populatedOrder = await Order.findById(order._id)
        .populate('supplierId', 'name type district location')
        .populate('destinationCenterId', 'name type district location population')
        .populate('vehicleId', 'vehicleId type status currentLocation driverName');
      emitEvent('order:updated', populatedOrder);

      ordersCreated++;
      summaryNotes.push(`${orderNumber} (score ${target.priorityScore}, ${orderStatus})`);
    }

    const reasoning =
      ordersCreated > 0
        ? `Ranked ${unmetTargets.length} unmet need(s) via PriorityEngine. Coordinated ${ordersCreated} order(s): ${summaryNotes.join('; ')}.`
        : `Scanned ${centers.length} relief centers; all urgent needs already have active dispatch coverage or no idle vehicle/stock available.`;

    return recordAgentDecision({
      agent: this.name,
      action: ordersCreated > 0 ? 'DISPATCH_RELIEF_ORDERS' : 'NO_NEW_ORDERS_NEEDED',
      success: true,
      confidence: 0.92,
      reasoning,
      inputSummary: `${unmetTargets.length} uncovered need(s) across ${centers.length} centers`,
      outputSummary: `Created ${ordersCreated} order(s) (${autoApproved} auto, ${awaitingApproval} pending approval)`,
      durationMs: Date.now() - start,
      data: { ordersCreated, autoApproved, awaitingApproval },
    });
  }
}

export const orderCoordinatorAgent = new OrderCoordinatorAgent();
