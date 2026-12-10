import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db';
import { seedDatabase } from '../src/scripts/seed';
import { evaluateRouteRisk, planSafestRoute, pointInPolygon, ZoneGeometryLike } from '../src/services/routingService';
import { rankSuppliersForNeed, SupplierRankInput } from '../src/agents/SupplyDiscoveryAgent';
import { computeNeedPriorityScore } from '../src/services/priorityEngine';
import { computePredictiveDepletions } from '../src/services/predictiveService';
import { fleetTrackerAgent } from '../src/agents/FleetTrackerAgent';
import { weatherMonitorAgent } from '../src/agents/WeatherMonitorAgent';
import { orchestrator } from '../src/agents/Orchestrator';
import { createCirclePolygon } from '../src/utils/geo';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from '../src/utils/jwt';

describe('Unit Tests: Agents, Routing, Priority & Security', () => {
  it('pointInPolygon detects interior and exterior coordinates accurately', () => {
    const ring = createCirclePolygon(77.65, 12.93, 2.0)[0];
    expect(pointInPolygon([77.65, 12.93], ring)).toBe(true);
    expect(pointInPolygon([77.75, 13.05], ring)).toBe(false);
  });

  it('evaluateRouteRisk flags disaster zone intersection and mitigates flood-capable vehicles', () => {
    const floodZone: ZoneGeometryLike = {
      _id: 'zone-bellandur',
      name: 'Bellandur Flood',
      type: 'flood',
      severity: 5,
      active: true,
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.65, 12.93, 2.0) },
    };

    const crossingRoute: [number, number][] = [
      [77.61, 12.93],
      [77.65, 12.93],
      [77.69, 12.93],
    ];
    const clearRoute: [number, number][] = [
      [77.61, 12.93],
      [77.65, 12.98],
      [77.69, 12.93],
    ];

    const standardEval = evaluateRouteRisk(crossingRoute, [floodZone], false);
    const floodCapableEval = evaluateRouteRisk(crossingRoute, [floodZone], true);
    const clearEval = evaluateRouteRisk(clearRoute, [floodZone], false);

    expect(standardEval.intersectedZones).toHaveLength(1);
    expect(standardEval.riskScore).toBeGreaterThanOrEqual(70);
    expect(floodCapableEval.riskScore).toBeLessThan(standardEval.riskScore);
    expect(clearEval.intersectedZones).toHaveLength(0);
    expect(clearEval.riskScore).toBeLessThan(30);
  });

  it('planSafestRoute generates detour candidates when direct route intersects active zone', async () => {
    const landslideZone: ZoneGeometryLike = {
      _id: 'zone-nh275',
      name: 'NH-275 Landslide',
      type: 'landslide',
      severity: 5,
      active: true,
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.65, 12.93, 1.8) },
    };

    const plan = await planSafestRoute([77.60, 12.93], [77.70, 12.93], [landslideZone], false);
    expect(plan.candidates.length).toBeGreaterThanOrEqual(1);
    expect(plan.best.riskScore).toBeLessThanOrEqual(100);
  });

  it('rankSuppliersForNeed prioritizes stock coverage, proximity, and reliabilityScore', () => {
    const suppliers: SupplierRankInput[] = [
      {
        _id: 'sup-far-low',
        name: 'Far Low Stock Depot',
        location: { coordinates: [77.82, 13.15] },
        inventory: [{ item: 'Drinking Water (20L Can)', category: 'water', quantity: 20, unit: 'cans' }],
        reliabilityScore: 70,
        avgResponseMins: 30,
        isActive: true,
      },
      {
        _id: 'sup-near-high',
        name: 'Koramangala Central Depot',
        location: { coordinates: [77.6245, 12.9352] },
        inventory: [{ item: 'Drinking Water (20L Can)', category: 'water', quantity: 500, unit: 'cans' }],
        reliabilityScore: 96,
        avgResponseMins: 12,
        isActive: true,
      },
      {
        _id: 'sup-inactive',
        name: 'Inactive Depot',
        location: { coordinates: [77.67, 12.93] },
        inventory: [{ item: 'Drinking Water (20L Can)', category: 'water', quantity: 999, unit: 'cans' }],
        reliabilityScore: 99,
        avgResponseMins: 10,
        isActive: false,
      },
    ];

    const ranked = rankSuppliersForNeed(suppliers, 77.674, 12.9312, 'Drinking Water', 150);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].supplierId).toBe('sup-near-high');
    expect(ranked[0].matchScore).toBeGreaterThan(ranked[1].matchScore);
    expect(ranked[0].stockCoverage).toBe(100);
  });

  it('computeNeedPriorityScore weights severity, population, urgency, and nearby hazard risk', () => {
    const activeZone: ZoneGeometryLike = {
      _id: 'z-1',
      type: 'flood',
      severity: 5,
      active: true,
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.674, 12.9312, 1.5) },
    };

    const criticalNearHazard = computeNeedPriorityScore({
      priority: 'critical',
      population: 1450,
      deadline: new Date(Date.now() + 60 * 60 * 1000),
      centerCoordinates: [77.674, 12.9312],
      activeZones: [activeZone],
    });

    const lowSafe = computeNeedPriorityScore({
      priority: 'low',
      population: 300,
      deadline: new Date(Date.now() + 48 * 3600 * 1000),
      centerCoordinates: [77.59, 13.1],
      activeZones: [activeZone],
    });

    expect(criticalNearHazard.priorityScore).toBeGreaterThanOrEqual(85);
    expect(lowSafe.priorityScore).toBeLessThan(30);
    expect(criticalNearHazard.priorityScore).toBeGreaterThan(lowSafe.priorityScore);
  });

  it('hashes passwords with bcrypt and verifies short-lived role JWTs', async () => {
    const hash = await hashPassword('secret123');
    expect(await verifyPassword('secret123', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);

    const token = signJwt({
      sub: 'user-1',
      email: 'admin@reliefgrid.org',
      name: 'Cmdr. Ananya Rao',
      role: 'admin',
    });
    const decoded = verifyJwt(token);
    expect(decoded?.role).toBe('admin');
    expect(verifyJwt(`${token}tamper`)).toBeNull();
  });
});

describe('Orchestrator & Predictive Service (In-Memory MongoDB)', () => {
  beforeAll(async () => {
    await connectDB();
    await seedDatabase();
  });

  afterAll(async () => {
    orchestrator.stopLoops();
    await disconnectDB();
  });

  it('orchestrator.runCycle executes WeatherMonitor, Replanning, and OrderCoordinator', async () => {
    const result = await orchestrator.runCycle('manual');
    expect(result.correlationId).toMatch(/^cyc-/);
    expect(result.replanning).toBeDefined();
    expect(result.coordination).toBeDefined();
  });

  it('computePredictiveDepletions returns sorted hourly depletion forecasts', async () => {
    const forecasts = await computePredictiveDepletions();
    expect(forecasts.length).toBeGreaterThan(0);
    expect(forecasts[0].estimatedHoursLeft).toBeLessThanOrEqual(forecasts[forecasts.length - 1].estimatedHoursLeft);
  });

  it('weatherMonitorAgent.run polls weather across relief centers and logs decision', async () => {
    const res = await weatherMonitorAgent.run({
      correlationId: 'test-wx',
      trigger: 'manual',
      shared: {},
    });
    expect(res.success).toBe(true);
    expect(res.data.checkedCenters).toBeGreaterThan(0);
  });

  it('fleetTrackerAgent.run advances active vehicles and reports telemetry', async () => {
    const res = await fleetTrackerAgent.run({
      correlationId: 'test-flt',
      trigger: 'manual',
      shared: {},
    });
    expect(res.success).toBe(true);
    expect(res.data.movedVehicles).toBeGreaterThanOrEqual(0);
  });
});
