# ReliefGrid API Reference

Base URL: `http://localhost:5000/api`

## Health & Settings
- `GET /health` — Service, database mode (`atlas` | `memory`), and Gemini LLM status
- `GET /settings` — Current weather thresholds & auto-approval rules
- `PUT /settings` — Update thresholds (`rainfallThresholdMm`, `windThresholdKmh`, `autoApproveMaxRiskScore`, etc.)

## Core Resources
- `GET /suppliers` | `GET /suppliers/nearby?lng=&lat=&radiusKm=&item=` | `POST /suppliers` | `PATCH /suppliers/:id`
- `GET /vehicles` | `GET /vehicles/:id` | `POST /vehicles` | `PATCH /vehicles/:id`
- `GET /centers` | `GET /centers/:id` | `POST /centers` | `PATCH /centers/:id`
- `GET /zones` | `GET /zones/:id` | `POST /zones` | `PATCH /zones/:id`
- `GET /orders` | `GET /orders/:id` | `POST /orders` | `POST /orders/:id/approve`

## Agents, Alerts & Live Simulations
- `GET /agents/status` — Live status, last action, confidence, and latency of all 7 agents
- `GET /agents/logs` — Paginated reasoning timeline
- `POST /agents/run` — Trigger immediate Orchestrator cycle
- `GET /alerts` | `POST /alerts/:id/acknowledge`
- `POST /simulate/disaster` — Spawn flood/storm/landslide zone & trigger ReplanningAgent
- `POST /simulate/needs` — Inject urgent center need & trigger OrderCoordinatorAgent
- `POST /simulate/block-road` — Block an active vehicle & trigger reassignment
- `POST /simulate/breakdown` — Trigger vehicle breakdown & backup reassignment
- `POST /simulate/scenario` — Run full cascading disaster scenario

## Socket.IO Events
- `vehicle:position` — Live coordinates, speed, heading, fuel
- `zone:updated` — Newly created or modified disaster zone polygon
- `order:updated` — Order status/route/timeline update
- `agent:log` — Real-time agent reasoning log entry
- `alert:new` — Priority operational alert

