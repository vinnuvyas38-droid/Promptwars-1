import { Request, Response } from 'express';
import { z } from 'zod';
import { llmClient } from '../ai/llmClient';
import { AgentLog, DisasterZone, Order, ReliefCenter, Vehicle } from '../models';
import { emitEvent } from '../realtime/socket';
import { planSafestRoute } from '../services/routingService';
import { computePredictiveDepletions } from '../services/predictiveService';
import { orchestrator } from '../agents/Orchestrator';
import { validateBody } from '../utils/validate';

const chatSchema = z
  .object({
    message: z.string().min(1).max(600),
  })
  .strict();

const copilotPlanSchema = z.object({
  tool: z.enum([
    'query_low_stock_centers',
    'query_active_zones',
    'query_fleet_status',
    'reroute_avoiding_zone',
    'trigger_emergency_dispatch',
    'get_predictive_depletions',
    'get_situation_summary',
  ]),
  filterKeyword: z.string().optional(),
  zoneNumberOrName: z.string().optional(),
});

export async function copilotChat(req: Request, res: Response): Promise<void> {
  const payload = validateBody(chatSchema, req, res);
  if (!payload) return;

  const text = payload.message.trim();
  const lower = text.toLowerCase();

  const planResult = await llmClient.generateStructured({
    systemPrompt:
      'You are ReliefGrid Copilot router. Map the operator request to one backend tool and optional filterKeyword or zoneNumberOrName.',
    userPrompt: `Operator message: "${text}"`,
    schema: copilotPlanSchema,
    fallback: () => {
      if (lower.includes('reroute') || lower.includes('avoid')) {
        const zoneMatch = lower.match(/zone\s*(\d+)/i);
        return {
          tool: 'reroute_avoiding_zone' as const,
          zoneNumberOrName: zoneMatch ? zoneMatch[1] : undefined,
        };
      }
      if (lower.includes('run out') || lower.includes('predict') || lower.includes('hours')) {
        return { tool: 'get_predictive_depletions' as const };
      }
      if (lower.includes('water') || lower.includes('food') || lower.includes('medicine') || lower.includes('need') || lower.includes('shortage') || lower.includes('running out')) {
        const kw = lower.includes('water')
          ? 'water'
          : lower.includes('food') || lower.includes('meal')
          ? 'food'
          : lower.includes('med') || lower.includes('antibiotic')
          ? 'medicine'
          : undefined;
        return { tool: 'query_low_stock_centers' as const, filterKeyword: kw };
      }
      if (lower.includes('zone') || lower.includes('flood') || lower.includes('hazard')) {
        return { tool: 'query_active_zones' as const };
      }
      if (lower.includes('truck') || lower.includes('vehicle') || lower.includes('fleet') || lower.includes('blocked')) {
        return { tool: 'query_fleet_status' as const };
      }
      if (lower.includes('dispatch') || lower.includes('send')) {
        return { tool: 'trigger_emergency_dispatch' as const };
      }
      return { tool: 'get_situation_summary' as const };
    },
  });

  const { tool, filterKeyword, zoneNumberOrName } = planResult.data;
  let answer: string;
  let toolData: unknown;

  if (tool === 'query_low_stock_centers') {
    const centers = await ReliefCenter.find();
    const matches: Array<{ center: string; district: string; item: string; remaining: number; priority: string }> = [];
    for (const c of centers) {
      for (const n of c.needs) {
        const rem = n.quantityNeeded - n.quantityReceived;
        if (rem <= 0) continue;
        if (filterKeyword && !n.item.toLowerCase().includes(filterKeyword.toLowerCase())) continue;
        matches.push({
          center: c.name,
          district: c.district,
          item: n.item,
          remaining: rem,
          priority: n.priority,
        });
      }
    }
    toolData = matches;
    answer =
      matches.length > 0
        ? `Found ${matches.length} urgent supply gap(s)${filterKeyword ? ` matching "${filterKeyword}"` : ''}:\n` +
          matches
            .slice(0, 5)
            .map((m) => `• ${m.center} (${m.district}): needs ${m.remaining} more ${m.item} [${m.priority.toUpperCase()}]`)
            .join('\n')
        : `All relief centers currently have sufficient coverage${filterKeyword ? ` for "${filterKeyword}"` : ''}.`;
  } else if (tool === 'query_active_zones') {
    const zones = await DisasterZone.find({ active: true }).sort({ severity: -1 });
    toolData = zones.map((z) => ({ name: z.name, type: z.type, severity: z.severity }));
    answer =
      zones.length > 0
        ? `${zones.length} active disaster zone(s):\n` +
          zones.map((z, i) => `• Zone ${i + 1}: ${z.name} (${z.type.toUpperCase()}, severity ${z.severity}/5)`).join('\n')
        : 'No active disaster zones detected right now.';
  } else if (tool === 'query_fleet_status') {
    const vehicles = await Vehicle.find();
    const byStatus = {
      enroute: vehicles.filter((v) => v.status === 'enroute').map((v) => v.vehicleId),
      idle: vehicles.filter((v) => v.status === 'idle').map((v) => v.vehicleId),
      blocked: vehicles.filter((v) => v.status === 'blocked').map((v) => v.vehicleId),
    };
    toolData = byStatus;
    answer = `Fleet summary (${vehicles.length} total units):\n• En Route (${byStatus.enroute.length}): ${byStatus.enroute.join(', ') || 'None'}\n• Idle Ready (${byStatus.idle.length}): ${byStatus.idle.join(', ') || 'None'}\n• Blocked (${byStatus.blocked.length}): ${byStatus.blocked.join(', ') || 'None'}`;
  } else if (tool === 'reroute_avoiding_zone') {
    const activeZones = await DisasterZone.find({ active: true }).sort({ createdAt: 1 });
    let targetZone = activeZones[0];
    if (zoneNumberOrName) {
      const idx = Number(zoneNumberOrName) - 1;
      if (Number.isInteger(idx) && activeZones[idx]) {
        targetZone = activeZones[idx];
      } else {
        targetZone =
          activeZones.find((z) => z.name.toLowerCase().includes(zoneNumberOrName.toLowerCase())) ?? targetZone;
      }
    }

    const activeOrders = await Order.find({ status: { $in: ['in_transit', 'dispatched', 'approved'] } });
    let reroutedCount = 0;

    for (const order of activeOrders) {
      const coords = (order.route?.geometry?.coordinates ?? []) as [number, number][];
      if (coords.length < 2) continue;
      const plan = await planSafestRoute(coords[0], coords[coords.length - 1], activeZones, false);
      order.route = {
        geometry: { type: 'LineString', coordinates: plan.best.coordinates },
        distanceKm: plan.best.distanceKm,
        etaMin: plan.best.etaMin,
        riskScore: plan.best.riskScore,
        avoidedZones: targetZone ? [targetZone._id] : [],
      };
      order.status = 'rerouted';
      order.timeline.push({
        status: 'rerouted',
        time: new Date(),
        note: `Copilot operator command: rerouted avoiding ${targetZone?.name ?? 'active zones'}`,
      });
      await order.save();
      const populated = await Order.findById(order._id)
        .populate('supplierId', 'name type district location')
        .populate('destinationCenterId', 'name type district location')
        .populate('vehicleId', 'vehicleId type status currentLocation driverName');
      emitEvent('order:updated', populated);
      reroutedCount++;
    }

    const log = await AgentLog.create({
      agent: 'CopilotAssistant',
      action: 'COPILOT_REROUTE_FLEET',
      reasoning: `Operator requested rerouting avoiding ${targetZone?.name ?? 'hazard zones'}. Recomputed ${reroutedCount} active order route(s).`,
      confidence: 0.94,
      inputSummary: text,
      outputSummary: `Rerouted ${reroutedCount} active orders`,
      durationMs: 320,
    });
    emitEvent('agent:log', log);

    toolData = { reroutedCount, avoidedZone: targetZone?.name };
    answer = `Executed route recomputation across ${reroutedCount} active dispatch order(s) avoiding ${targetZone?.name ?? 'all active zones'}. Updated trajectories pushed live to the Command Map.`;
  } else if (tool === 'trigger_emergency_dispatch') {
    const cycle = await orchestrator.runCycle('manual');
    toolData = cycle;
    answer = `Triggered an immediate Orchestrator coordination cycle (${cycle.correlationId}). SupplyDiscoveryAgent and OrderCoordinatorAgent evaluated all unmet needs and updated the Orders Board.`;
  } else if (tool === 'get_predictive_depletions') {
    const forecasts = await computePredictiveDepletions();
    toolData = forecasts.slice(0, 5);
    answer =
      forecasts.length > 0
        ? `Predictive depletion radar (${forecasts.length} alerts):\n` +
          forecasts.slice(0, 4).map((f) => `• ${f.forecastMessage}`).join('\n')
        : 'No relief centers are projected to deplete critical supplies within the next 18 hours.';
  } else {
    const [ordersCount, activeZonesCount, enrouteCount, centersCount] = await Promise.all([
      Order.countDocuments({ status: { $nin: ['delivered', 'failed', 'rejected'] } }),
      DisasterZone.countDocuments({ active: true }),
      Vehicle.countDocuments({ status: 'enroute' }),
      ReliefCenter.countDocuments(),
    ]);
    toolData = { ordersCount, activeZonesCount, enrouteCount, centersCount };
    answer = `Live Grid Summary: ${ordersCount} active relief orders, ${enrouteCount} vehicles en route, ${activeZonesCount} active disaster zones, supporting ${centersCount} relief centers across Bengaluru.`;
  }

  res.json({
    data: {
      tool,
      answer,
      toolData,
      provider: planResult.provider,
    },
  });
}

