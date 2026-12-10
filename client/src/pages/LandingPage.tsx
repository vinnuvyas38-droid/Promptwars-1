import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  CloudRain,
  Compass,
  Layers,
  Moon,
  Radio,
  ShieldAlert,
  Sun,
  Truck,
  Zap,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { AnimatedCounter, Badge, Button, GlassCard, Skeleton } from '../components/ui/primitives';

const CommandMap = lazy(() => import('../components/map/CommandMap').then((m) => ({ default: m.CommandMap })));

const AGENT_PIPELINE = [
  {
    step: '01',
    name: 'WeatherMonitorAgent',
    desc: 'Polls Open-Meteo telemetry across relief sectors and converts extreme rain/wind thresholds into GeoJSON disaster polygons.',
    icon: CloudRain,
    color: 'text-cyan-400',
  },
  {
    step: '02',
    name: 'SupplyDiscoveryAgent',
    desc: 'Runs MongoDB 2dsphere geo queries to rank nearby warehouses and pharmacies by stock coverage, distance, and reliability.',
    icon: Layers,
    color: 'text-violet-400',
  },
  {
    step: '03',
    name: 'RoutePlannerAgent',
    desc: 'Queries OSRM for candidate routes, scores disaster-polygon intersections, and synthesizes lateral waypoint detours.',
    icon: Compass,
    color: 'text-emerald-400',
  },
  {
    step: '04',
    name: 'OrderCoordinatorAgent',
    desc: 'Uses structured Gemini JSON reasoning to pair supplier, vehicle, and safe route—auto-approving low-risk dispatches.',
    icon: Bot,
    color: 'text-amber-400',
  },
  {
    step: '05',
    name: 'ReplanningAgent',
    desc: 'Continuously watches FleetTrackerAgent telemetry and instantly reroutes or reassigns orders if a road floods or blocks.',
    icon: Zap,
    color: 'text-rose-400',
  },
];

export function LandingPage() {
  const { setPage, theme, toggleTheme, centers, vehicles, zones, orders, socketConnected } = useAppData();

  const totalServed = centers.reduce((acc, c) => acc + c.population, 0);
  const activeZones = zones.filter((z) => z.active).length;

  return (
    <div className="min-h-screen relative overflow-hidden bg-[var(--bg-canvas)]">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-xl focus:bg-cyan-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Animated Hero Gradient Orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 35, 0], y: [0, -25, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-cyan-500/18 blur-[120px]"
        />
        <motion.div
          animate={{ x: [0, -40, 0], y: [0, 30, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-24 -right-32 h-[540px] w-[540px] rounded-full bg-violet-600/18 blur-[130px]"
        />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 mx-auto max-w-7xl px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-600 text-white shadow-lg shadow-cyan-500/25">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
              ReliefGrid
            </span>
            <span className="ml-2 hidden sm:inline-block text-[11px] font-mono text-slate-400">v2.0 COMMAND</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge tone={socketConnected ? 'emerald' : 'amber'} pulse={socketConnected}>
            {socketConnected ? 'TELEMETRY LIVE' : 'CONNECTING'}
          </Badge>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="rounded-xl p-2 glass-panel hover:border-cyan-500/40 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button onClick={() => setPage('command')}>
            Open Command Center
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <main id="landing-main" tabIndex={-1} className="outline-none">
      <section className="relative z-10 mx-auto max-w-7xl px-6 pt-8 pb-16 grid lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 space-y-6"
        >
          <Badge tone="cyan" pulse>
            <Radio className="h-3 w-3" />
            MULTI-AGENT EMERGENCY LOGISTICS OS
          </Badge>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            Autonomous relief logistics when{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 bg-clip-text text-transparent">
              every minute matters.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">
            ReliefGrid deploys 7 specialized AI agents that continuously monitor weather hazards, discover nearby
            stock, compute flood-safe OSRM detours, and autonomously coordinate live fleet deliveries.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button size="lg" onClick={() => setPage('command')}>
              Launch Command Center
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => setPage('simulation')}>
              Run Disaster Simulation
            </Button>
          </div>

          {/* Live Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
            <GlassCard className="p-3.5">
              <div className="text-[11px] text-slate-400">People Covered</div>
              <div className="text-xl font-bold mt-0.5 text-cyan-400">
                <AnimatedCounter value={totalServed || 5090} />
              </div>
            </GlassCard>
            <GlassCard className="p-3.5">
              <div className="text-[11px] text-slate-400">Fleet Units</div>
              <div className="text-xl font-bold mt-0.5 text-violet-400">
                <AnimatedCounter value={vehicles.length || 15} />
              </div>
            </GlassCard>
            <GlassCard className="p-3.5">
              <div className="text-[11px] text-slate-400">Active Zones</div>
              <div className="text-xl font-bold mt-0.5 text-rose-400">
                <AnimatedCounter value={activeZones} />
              </div>
            </GlassCard>
            <GlassCard className="p-3.5">
              <div className="text-[11px] text-slate-400">Relief Orders</div>
              <div className="text-xl font-bold mt-0.5 text-emerald-400">
                <AnimatedCounter value={orders.length || 10} />
              </div>
            </GlassCard>
          </div>
        </motion.div>

        {/* Live Map Preview Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-6"
        >
          <GlassCard className="p-2.5 border-cyan-500/25 shadow-2xl">
            <div className="flex items-center justify-between px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono font-semibold">BENGALURU LIVE GRID</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">OSRM + Open-Meteo + Socket.IO</span>
            </div>
            <div className="h-[380px] sm:h-[420px] w-full rounded-xl overflow-hidden relative">
              <Suspense fallback={<Skeleton className="h-full w-full" />}>
                <CommandMap miniPreview />
              </Suspense>
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-between gap-2 z-[400]">
                <div className="glass-panel rounded-xl px-3 py-2 text-[11px] font-mono">
                  <span className="text-cyan-400 font-bold">{vehicles.filter((v) => v.status === 'enroute').length}</span>{' '}
                  vehicles moving live
                </div>
                <div className="glass-panel rounded-xl px-3 py-2 text-[11px] font-mono text-rose-400">
                  {activeZones} hazard zones tracked
                </div>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      </section>

      {/* Feature Bento */}
      <section className="relative z-10 mx-auto max-w-7xl px-6 py-12">
        <div className="grid md:grid-cols-3 gap-5">
          <GlassCard hover className="p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold">Hazard-Aware Detour Routing</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Every candidate OSRM path is scored against active GeoJSON disaster polygons. Unsafe corridors trigger
              automatic lateral waypoint detours and flood-capable fleet matching.
            </p>
          </GlassCard>

          <GlassCard hover className="p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <Bot className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold">Explainable Multi-Agent Reasoning</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Gemini structured JSON outputs validated via Zod—paired with deterministic rule-based fallbacks so
              critical operations never stall even offline.
            </p>
          </GlassCard>

          <GlassCard hover className="p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Truck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold">Sub-3s Live Fleet Telemetry</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Watch vehicles progress along active relief corridors with live heading, fuel, ETA, and instant
              reassignment when roadblocks or breakdowns strike.
            </p>
          </GlassCard>
        </div>
      </section>

      {/* How the AI Agents Work Flow */}
      <section className="relative z-10 mx-auto max-w-7xl px-6 py-12 pb-20">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <Badge tone="violet">AUTONOMOUS COORDINATION LOOP</Badge>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">How the AI Agents Coordinate Relief</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            An Orchestrator continuously runs the detect → plan → act → monitor loop with full human-readable reasoning.
          </p>
        </div>

        <div className="grid md:grid-cols-5 gap-4">
          {AGENT_PIPELINE.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06 }}
              >
                <GlassCard hover className="p-5 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs font-bold text-slate-400">{item.step}</span>
                      <Icon className={`h-5 w-5 ${item.color}`} />
                    </div>
                    <h4 className="text-sm font-bold mb-2">{item.name}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                </GlassCard>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <Button size="lg" onClick={() => setPage('command')}>
            Enter Live Command Center
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </section>
      </main>
    </div>
  );
}

