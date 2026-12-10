import { Request, Response } from 'express';
import { z } from 'zod';
import { AgentLog, Alert, DisasterZone, Order, ReliefCenter, Supplier, Vehicle } from '../models';
import { getGlobalSettings, Setting } from '../models/Setting';
import { getAgentStates } from '../agents/types';
import { orchestrator } from '../agents/Orchestrator';
import { computeNeedPriorityScore, ScoredNeed } from '../services/priorityEngine';
import { computePredictiveDepletions } from '../services/predictiveService';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';

const updateSettingsSchema = z
  .object({
    rainfallThresholdMm: z.number().min(10).max(300).optional(),
    windThresholdKmh: z.number().min(20).max(200).optional(),
    autoApproveMaxRiskScore: z.number().min(0).max(100).optional(),
    requireHumanApprovalForCritical: z.boolean().optional(),
    orchestratorEnabled: z.boolean().optional(),
    notificationsEnabled: z.boolean().optional(),
    soundAlertsEnabled: z.boolean().optional(),
    weatherPollIntervalSec: z.number().min(30).max(3600).optional(),
  })
  .strict();

export async function listAgentLogs(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req, 50, 200);
  const filter: Record<string, unknown> = {};
  if (req.query.agent) filter.agent = req.query.agent;

  const [items, total] = await Promise.all([
    AgentLog.find(filter).sort({ timestamp: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
    AgentLog.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function getAgentStatuses(_req: Request, res: Response): Promise<void> {
  res.json({ data: getAgentStates() });
}

export async function triggerAgentCycle(_req: Request, res: Response): Promise<void> {
  const result = await orchestrator.runCycle('manual');
  res.json({ data: result });
}

export async function listAlerts(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req, 30, 100);
  const filter: Record<string, unknown> = {};
  if (req.query.acknowledged !== undefined) {
    filter.acknowledged = req.query.acknowledged === 'true';
  }
  if (req.query.severity) filter.severity = req.query.severity;

  const [items, total] = await Promise.all([
    Alert.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
    Alert.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function acknowledgeAlert(req: Request, res: Response): Promise<void> {
  const alert = await Alert.findByIdAndUpdate(
    req.params.id,
    { acknowledged: true },
    { new: true }
  );
  if (!alert) {
    res.status(404).json({ error: 'Alert not found' });
    return;
  }
  res.json({ data: alert });
}

export async function getSettings(_req: Request, res: Response): Promise<void> {
  const settings = await getGlobalSettings();
  res.json({ data: settings });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const payload = validateBody(updateSettingsSchema, req, res);
  if (!payload) return;
  await getGlobalSettings();
  const updated = await Setting.findOneAndUpdate({ key: 'global' }, payload, { new: true, runValidators: true });
  res.json({ data: updated });
}

export async function getPriorityNeeds(_req: Request, res: Response): Promise<void> {
  const [centers, activeZones] = await Promise.all([
    ReliefCenter.find(),
    DisasterZone.find({ active: true }),
  ]);

  const scored: ScoredNeed[] = [];
  for (const center of centers) {
    for (const need of center.needs) {
      const remainingQty = Math.max(0, need.quantityNeeded - need.quantityReceived);
      if (remainingQty <= 0) continue;
      const evalRes = computeNeedPriorityScore({
        priority: need.priority,
        population: center.population,
        deadline: need.deadline,
        centerCoordinates: center.location.coordinates,
        activeZones,
      });
      scored.push({
        centerId: String(center._id),
        centerName: center.name,
        district: center.district,
        population: center.population,
        item: need.item,
        remainingQty,
        priority: need.priority,
        priorityScore: evalRes.priorityScore,
        breakdown: evalRes.breakdown,
      });
    }
  }
  scored.sort((a, b) => b.priorityScore - a.priorityScore);
  res.json({ data: scored });
}

export async function getPredictiveAlerts(_req: Request, res: Response): Promise<void> {
  const forecasts = await computePredictiveDepletions();
  res.json({ data: forecasts });
}

export async function getSitrepReport(_req: Request, res: Response): Promise<void> {
  const [suppliers, vehicles, centers, zones, orders, logs, predictive] = await Promise.all([
    Supplier.countDocuments({ isActive: true }),
    Vehicle.find(),
    ReliefCenter.find(),
    DisasterZone.find({ active: true }),
    Order.find().sort({ createdAt: -1 }).limit(20),
    AgentLog.find().sort({ timestamp: -1 }).limit(10),
    computePredictiveDepletions(),
  ]);

  res.json({
    data: {
      generatedAt: new Date().toISOString(),
      region: 'Bengaluru & Surrounding Districts',
      summary: {
        activeSuppliers: suppliers,
        totalVehicles: vehicles.length,
        enrouteVehicles: vehicles.filter((v) => v.status === 'enroute').length,
        blockedVehicles: vehicles.filter((v) => v.status === 'blocked').length,
        reliefCenters: centers.length,
        totalPeopleServed: centers.reduce((s, c) => s + c.population, 0),
        activeDisasterZones: zones.length,
        activeOrders: orders.filter((o) => !['delivered', 'rejected', 'failed'].includes(o.status)).length,
        deliveredOrders: orders.filter((o) => o.status === 'delivered').length,
      },
      zones: zones.map((z) => ({ name: z.name, type: z.type, severity: z.severity, description: z.description })),
      predictiveAlerts: predictive.slice(0, 6),
      recentOrders: orders.slice(0, 10).map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        priority: o.priority,
        riskScore: o.route?.riskScore ?? 0,
        etaMin: o.route?.etaMin ?? 0,
      })),
      recentAgentDecisions: logs.slice(0, 6).map((l) => ({
        agent: l.agent,
        action: l.action,
        reasoning: l.reasoning,
      })),
    },
  });
}
