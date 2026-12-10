import { Request, Response } from 'express';
import { Alert, DisasterZone, ReliefCenter, Vehicle } from '../models';
import { orchestrator } from '../agents/Orchestrator';
import { replanningAgent } from '../agents/ReplanningAgent';
import { emitEvent } from '../realtime/socket';
import { createCirclePolygon } from '../utils/geo';
import { validateBody } from '../utils/validate';
import { simulateDisasterSchema, simulateNeedsSchema } from '../validators/schemas';

export async function simulateDisaster(req: Request, res: Response): Promise<void> {
  const payload = validateBody(simulateDisasterSchema, req, res);
  if (!payload) return;

  const lng = payload.lng ?? 77.6412;
  const lat = payload.lat ?? 12.9352;
  const name = payload.name || `Simulated ${payload.type.toUpperCase()} Zone`;
  const description =
    payload.description ||
    `Live simulation: severe ${payload.type} reported near (${lat.toFixed(4)}, ${lng.toFixed(4)}), severity ${payload.severity}/5.`;

  const zone = await DisasterZone.create({
    name,
    type: payload.type,
    polygon: {
      type: 'Polygon',
      coordinates: createCirclePolygon(lng, lat, payload.radiusKm),
    },
    severity: payload.severity,
    source: 'manual',
    rainfallMm: payload.type === 'flood' || payload.type === 'storm' ? 98 : 0,
    windKmh: payload.type === 'storm' ? 68 : 26,
    active: true,
    expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
    description,
  });

  emitEvent('zone:updated', zone);

  const alert = await Alert.create({
    type: 'disaster_zone',
    severity: payload.severity >= 4 ? 'critical' : 'high',
    message: `${zone.name}: ${description}`,
    relatedId: String(zone._id),
  });
  emitEvent('alert:new', alert);

  // Immediately evaluate active routes for replanning
  const replan = await replanningAgent.run({
    correlationId: `sim-dis-${Date.now()}`,
    trigger: 'simulation',
    shared: { zoneId: zone._id },
  });

  res.status(201).json({ data: { zone, alert, replan: replan.data } });
}

export async function simulateNeeds(req: Request, res: Response): Promise<void> {
  const payload = validateBody(simulateNeedsSchema, req, res);
  if (!payload) return;

  const center = payload.centerId
    ? await ReliefCenter.findById(payload.centerId)
    : await ReliefCenter.findOne().sort({ population: -1 });

  if (!center) {
    res.status(404).json({ error: 'No relief center found to assign urgent need' });
    return;
  }

  center.needs.push({
    item: payload.item,
    quantityNeeded: payload.quantityNeeded,
    quantityReceived: 0,
    priority: payload.priority,
    deadline: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });
  await center.save();

  const alert = await Alert.create({
    type: 'urgent_need',
    severity: payload.priority === 'critical' ? 'critical' : 'high',
    message: `Urgent need at ${center.name}: ${payload.quantityNeeded} units of ${payload.item}`,
    relatedId: String(center._id),
  });
  emitEvent('alert:new', alert);

  const cycle = await orchestrator.runCycle('simulation');
  res.status(201).json({ data: { center, alert, cycle } });
}

export async function simulateBlockRoad(_req: Request, res: Response): Promise<void> {
  const activeVehicle =
    (await Vehicle.findOne({ status: 'enroute' })) ??
    (await Vehicle.findOne({ status: 'assigned' })) ??
    (await Vehicle.findOne());

  if (!activeVehicle) {
    res.status(404).json({ error: 'No vehicle available to simulate roadblock' });
    return;
  }

  activeVehicle.status = 'blocked';
  activeVehicle.speedKmh = 0;
  activeVehicle.lastUpdated = new Date();
  await activeVehicle.save();
  emitEvent('vehicle:position', activeVehicle);

  const [lng, lat] = activeVehicle.currentLocation.coordinates;
  const zone = await DisasterZone.create({
    name: `Roadblock near ${activeVehicle.vehicleId}`,
    type: 'roadblock',
    polygon: {
      type: 'Polygon',
      coordinates: createCirclePolygon(lng, lat, 0.8),
    },
    severity: 4,
    source: 'manual',
    active: true,
    expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
    description: `Sudden roadblock / debris collapse blocking ${activeVehicle.vehicleId}.`,
  });
  emitEvent('zone:updated', zone);

  const alert = await Alert.create({
    type: 'vehicle_blocked',
    severity: 'critical',
    message: `Vehicle ${activeVehicle.vehicleId} blocked due to road obstruction!`,
    relatedId: String(activeVehicle._id),
  });
  emitEvent('alert:new', alert);

  const replan = await replanningAgent.run({
    correlationId: `sim-blk-${Date.now()}`,
    trigger: 'simulation',
    shared: { vehicleId: activeVehicle._id },
  });

  res.status(201).json({ data: { vehicle: activeVehicle, zone, alert, replan: replan.data } });
}

export async function simulateBreakdown(_req: Request, res: Response): Promise<void> {
  const vehicle = await Vehicle.findOne({ status: { $in: ['enroute', 'assigned'] } });
  if (!vehicle) {
    res.status(404).json({ error: 'No active en-route vehicle found for breakdown simulation' });
    return;
  }

  vehicle.status = 'blocked';
  vehicle.speedKmh = 0;
  vehicle.fuelLevel = Math.min(vehicle.fuelLevel, 12);
  vehicle.lastUpdated = new Date();
  await vehicle.save();
  emitEvent('vehicle:position', vehicle);

  const alert = await Alert.create({
    type: 'vehicle_breakdown',
    severity: 'critical',
    message: `Mechanical breakdown on ${vehicle.vehicleId} (${vehicle.driverName}). ReplanningAgent triggered.`,
    relatedId: String(vehicle._id),
  });
  emitEvent('alert:new', alert);

  const replan = await replanningAgent.run({
    correlationId: `sim-brk-${Date.now()}`,
    trigger: 'simulation',
    shared: { vehicleId: vehicle._id },
  });

  res.status(201).json({ data: { vehicle, alert, replan: replan.data } });
}

export async function simulateFullScenario(_req: Request, res: Response): Promise<void> {
  // 1. Trigger a flash flood along Koramangala-Bellandur corridor
  const zone = await DisasterZone.create({
    name: 'Scenario: Outer Ring Flash Flood',
    type: 'flood',
    polygon: {
      type: 'Polygon',
      coordinates: createCirclePolygon(77.652, 12.933, 1.5),
    },
    severity: 5,
    source: 'agent',
    rainfallMm: 132,
    windKmh: 58,
    active: true,
    expiresAt: new Date(Date.now() + 4 * 3600 * 1000),
    description: 'Cascading scenario: sudden monsoon cloudburst flooding Outer Ring Road corridor.',
  });
  emitEvent('zone:updated', zone);

  // 2. Add an urgent critical medical need at Victoria Hospital or Bellandur Shelter
  const center = await ReliefCenter.findOne().sort({ population: -1 });
  if (center) {
    center.needs.push({
      item: 'Drinking Water (20L Can)',
      quantityNeeded: 150,
      quantityReceived: 0,
      priority: 'critical',
      deadline: new Date(Date.now() + 90 * 60 * 1000),
    });
    await center.save();
  }

  const alert = await Alert.create({
    type: 'scenario_run',
    severity: 'critical',
    message: `Cascading Disaster Scenario activated: Level 5 flood + critical supply surge at ${center?.name ?? 'Relief Center'}.`,
    relatedId: String(zone._id),
  });
  emitEvent('alert:new', alert);

  // 3. Execute full Orchestrator cycle
  const cycle = await orchestrator.runCycle('simulation');

  res.status(201).json({
    data: {
      zone,
      centerName: center?.name,
      alert,
      cycle,
    },
  });
}
