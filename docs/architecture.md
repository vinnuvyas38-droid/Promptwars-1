# ReliefGrid Architecture

## Multi-Agent Coordination Loop

1. **WeatherMonitorAgent** (`server/src/agents/WeatherMonitorAgent.ts`):
   Polls Open-Meteo for each ReliefCenter coordinate (3-minute TTL cache). Exceeding configured rainfall (`rainfallThresholdMm`) or wind (`windThresholdKmh`) thresholds generates an active `DisasterZone` GeoJSON Polygon and emits `zone:updated` + `alert:new`.
2. **FleetTrackerAgent** (`server/src/agents/FleetTrackerAgent.ts`):
   Drives the 2.5s vehicle telemetry simulator along assigned `Order.route.geometry` coordinates, computes bearing/speed/fuel, updates `ReliefCenter.needs[].quantityReceived` on arrival, and emits `vehicle:position` and `order:updated`.
3. **SupplyDiscoveryAgent** (`server/src/agents/SupplyDiscoveryAgent.ts`):
   Executes MongoDB `$nearSphere` geo queries on `Supplier.location` and ranks candidates with `rankSuppliersForNeed`: 45% stock coverage, 35% proximity, 20% `reliabilityScore`.
4. **RoutePlannerAgent** (`server/src/agents/RoutePlannerAgent.ts`):
   Fetches candidate routes from OSRM, evaluates polyline intersection and proximity buffer against active `DisasterZone` polygons via `evaluateRouteRisk`, and synthesizes lateral perpendicular detour waypoints when risk >= 45 or a zone is intersected.
5. **OrderCoordinatorAgent** (`server/src/agents/OrderCoordinatorAgent.ts`):
   Uses `llmClient` (`@google/generative-ai` + Zod schema validation + deterministic fallback) to select the optimal supplier + vehicle pair, creates the `Order`, and auto-dispatches if `riskScore <= autoApproveMaxRiskScore` or flags `approvalRequired = true`.
6. **ReplanningAgent** (`server/src/agents/ReplanningAgent.ts`):
   Monitors `blocked` vehicles and active routes intersecting newly activated zones, reassigning idle backup vehicles and computing detour geometries automatically.
7. **Orchestrator** (`server/src/agents/Orchestrator.ts`):
   Executes the `detect -> plan -> act -> monitor` loop on schedule or manual/simulation trigger, recording every decision with human-readable reasoning in `AgentLog`.

