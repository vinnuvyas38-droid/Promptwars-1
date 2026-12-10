# ReliefGrid — AI-Powered Emergency Response & Supply Chain Command

ReliefGrid is an autonomous multi-agent disaster response and emergency logistics platform built for fast-changing flood, storm, and supply disruption scenarios. A coordinated network of 7 specialized AI agents continuously monitors weather hazards, discovers nearby relief inventory via MongoDB `2dsphere` geo queries, computes flood-safe OSRM detours, and dispatches live fleet units with real-time Socket.IO telemetry.

---

## Architecture

```mermaid
flowchart LR
    WX[Open-Meteo Weather API] --> WMA[WeatherMonitorAgent]
    WMA -->|Activates Polygon| DB[(MongoDB Atlas + 2dsphere)]
    OSRM[OSRM Routing API] --> RPA[RoutePlannerAgent]
    DB --> SDA[SupplyDiscoveryAgent]
    SDA --> OCA[OrderCoordinatorAgent]
    RPA --> OCA
    LLM[Gemini API / llmClient + Zod] --> OCA
    FTA[FleetTrackerAgent + Simulator] -->|2.5s GPS ticks| IO[Socket.IO Realtime]
    DB --> RPA2[ReplanningAgent]
    FTA -->|Blocked / Stalled| RPA2
    ORC[Orchestrator Loop] --> WMA & RPA2 & OCA
    OCA & RPA2 & WMA -->|Decisions & Reasoning| LOG[(AgentLog)]
    IO --> UI[React + Vite + Leaflet Command Center]
```

## Key Capabilities
- **7 Autonomous AI Agents**: `WeatherMonitorAgent`, `FleetTrackerAgent`, `SupplyDiscoveryAgent`, `RoutePlannerAgent`, `OrderCoordinatorAgent`, `ReplanningAgent`, and `Orchestrator`.
- **AI Chat Copilot**: Floating operator assistant executing live MongoDB queries and fleet rerouting commands.
- **Priority Scoring & Predictive Radar**: Ranks relief needs (0–100) by severity, population, urgency, and nearby hazard risk; forecasts supply depletion hours ahead.
- **Explainable AI & Human-in-the-Loop**: "Why this decision?" breakdown showing rejected alternatives + Approve/Reject controls with reason.
- **Multilingual & Role-Based**: English / Hindi / Kannada UI toggle, JWT login (`admin`, `dispatcher`, `driver`), mobile Driver View with photo delivery proof, SITREP PDF export, and CSV export.

## Screenshots & Views

| View | Highlights |
| :--- | :--- |
| **Landing & Overview** | Animated cyan-to-violet hero, live Bengaluru grid mini-map preview, 5-step AI pipeline |
| **Command Center** | Full-screen CartoDB Dark/Light Leaflet map, moving vehicles with trails, pulsing disaster zones, risk-colored routes, floating KPI cards |
| **AI Agents & Reasoning** | Live status cards for all 7 agents, confidence & latency badges, streaming reasoning timeline |
| **Orders Kanban & Drawer** | Kanban + Table views, Explainable AI comparison card, Approve/Reject with reason, Photo delivery proof |
| **Simulation Lab** | Live judge triggers: Trigger Flood, Create Urgent Need, Block Road, Breakdown, and Run Full Scenario |
| **Analytics & Centers** | Recharts throughput/category/risk heatmap charts, Predictive Depletion Radar, Need-vs-Received bars |

## Monorepo Structure

```text
/client      -> React + Vite + TypeScript + Tailwind v4 + Leaflet + Recharts + Framer Motion + jsPDF
/server      -> Express + TypeScript + Mongoose + Socket.IO + 7 AI Agents + Gemini llmClient
/docs        -> architecture.md, api.md, demo-script.md
render.yaml  -> Render deployment blueprint for /server
```

## Environment Variables

### Backend (`server/.env`)
| Variable | Description |
| :--- | :--- |
| `PORT` | Server port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB Atlas URI (falls back to in-memory MongoDB in local dev if omitted) |
| `GEMINI_API_KEY` | Google Gemini API key (falls back to rule-based reasoning if omitted) |
| `GEMINI_MODEL` | Gemini model name (default `gemini-2.0-flash`) |
| `CLIENT_URL` | Allowed Vercel/frontend origin(s) for CORS & Socket.IO |
| `JWT_SECRET` | Secret key for role-based JWT tokens |

### Frontend (`client/.env`)
| Variable | Description |
| :--- | :--- |
| `VITE_API_URL` | Deployed backend base URL (e.g. `https://reliefgrid-server.onrender.com`) |
| `VITE_SOCKET_URL` | Deployed Socket.IO URL (usually same as `VITE_API_URL`) |

## Quick Start

```bash
# 1. Install all dependencies
npm run install:all

# 2. Seed realistic Bengaluru dataset (12 suppliers, 15 vehicles, 6 centers, 3 zones, 10 orders)
npm run seed

# 3. Run backend & frontend
npm run dev:server
npm run dev:client

# 4. Run production build, lint, and tests
npm run lint
npm run build
npm test
```

## Demo Script (3 Minutes)
1. **Landing Overview**: Start on the Landing Page, highlight the live Bengaluru mini-map and 5-step AI pipeline, then click **Launch Command Center**.
2. **Command Center & Copilot**: Show live moving vehicles, pulsing flood/landslide zones, and ask AI Copilot *"Which centers are running out of water?"*.
3. **Human-in-the-Loop & Explainable AI**: Open **Orders**, click a proposed high-risk order (`ORD-2026-107`), inspect **Why this decision?**, and click **Approve**.
4. **Live Simulation**: Open **Simulation Lab**, click **Run Full Scenario**, then jump to **AI Agents** to view streaming reasoning and **Command Center** to watch detours update live.
5. **Driver Proof & SITREP PDF**: Switch to **Driver View** (or sign in as `driver@reliefgrid.org` / `driver123`) to submit photo proof of delivery, then export **SITREP PDF** from the top bar.

## Deployment
- **Backend (Render)**: Blueprint in [render.yaml](render.yaml) (`rootDir: server`, `npm install && npm run build`, `npm start`, health check `/api/health`).
- **Frontend (Vercel)**: Deploy `/client` with `client/vercel.json`, `npm run build`, output `dist`, and set `VITE_API_URL` + `VITE_SOCKET_URL`.
