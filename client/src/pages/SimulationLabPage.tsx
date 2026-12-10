import { useState } from 'react';
import { AlertOctagon, CloudLightning, Construction, Flame, Play, Siren, Wrench } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { api } from '../services/api';
import { useToast } from '../components/ui/ToastProvider';
import { Badge, Button, GlassCard } from '../components/ui/primitives';

export function SimulationLabPage() {
  const { centers, refreshAll, setPage } = useAppData();
  const { pushToast } = useToast();

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [selectedCenterId, setSelectedCenterId] = useState<string>('');
  const [needItem, setNeedItem] = useState('Drinking Water (20L Can)');
  const [needQty, setNeedQty] = useState(140);
  const [floodSeverity, setFloodSeverity] = useState(4);
  const [simFeed, setSimFeed] = useState<Array<{ time: string; label: string; detail: string }>>([]);

  const logEvent = (label: string, detail: string) => {
    setSimFeed((prev) => [{ time: new Date().toLocaleTimeString(), label, detail }, ...prev].slice(0, 12));
  };

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
      await refreshAll();
    } catch (err) {
      pushToast({ title: 'Simulation Failed', description: (err as Error).message, tone: 'error' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Badge tone="rose" pulse>LIVE JUDGE DEMO SANDBOX</Badge>
          <h1 className="text-2xl font-bold tracking-tight mt-2">Disaster Simulation Lab</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Inject real-time emergencies and watch WeatherMonitor, ReplanningAgent, and OrderCoordinator respond autonomously.
          </p>
        </div>

        <Button
          size="lg"
          disabled={busyAction !== null}
          onClick={() =>
            runAction('scenario', async () => {
              await api.simulateScenario();
              logEvent('Full Cascading Scenario', 'Activated Level 5 Outer Ring Flood + Critical Supply Surge + Orchestrator Cycle.');
              pushToast({
                title: 'Cascading Scenario Running',
                description: 'Agents created flood zone, planned detours, and coordinated emergency orders.',
                tone: 'warning',
              });
            })
          }
        >
          <Flame className="h-4 w-4" />
          {busyAction === 'scenario' ? 'Running Scenario...' : 'Run Full Scenario'}
        </Button>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Trigger Flood */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <CloudLightning className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Trigger Flash Flood Zone</h3>
              <p className="text-[11px] text-slate-400">Spawns active GeoJSON polygon and triggers ReplanningAgent.</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span>Severity Level (1–5)</span>
            <input
              type="range"
              min={1}
              max={5}
              value={floodSeverity}
              onChange={(e) => setFloodSeverity(Number(e.target.value))}
              className="accent-rose-500"
            />
            <span className="font-mono font-bold text-rose-400">{floodSeverity}/5</span>
          </div>

          <Button
            variant="danger"
            className="w-full"
            disabled={busyAction !== null}
            onClick={() =>
              runAction('flood', async () => {
                const res = await api.simulateDisaster({ type: 'flood', severity: floodSeverity, radiusKm: 1.8 });
                logEvent('Flood Triggered', `${res.data.zone.name} (severity ${floodSeverity}/5)`);
                pushToast({ title: 'Flood Zone Activated', description: res.data.zone.name, tone: 'error' });
              })
            }
          >
            <AlertOctagon className="h-4 w-4" />
            {busyAction === 'flood' ? 'Triggering...' : 'Trigger Flood'}
          </Button>
        </GlassCard>

        {/* Create Urgent Need */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
              <Siren className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Create Urgent Center Need</h3>
              <p className="text-[11px] text-slate-400">Triggers SupplyDiscovery + RoutePlanner + OrderCoordinator.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <select
              value={selectedCenterId}
              onChange={(e) => setSelectedCenterId(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-300/60 dark:border-slate-700 bg-slate-900/50 px-3 py-2 outline-none"
            >
              <option value="">Auto-select highest-population center</option>
              {centers.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <input
              value={needItem}
              onChange={(e) => setNeedItem(e.target.value)}
              className="rounded-xl border border-slate-300/60 dark:border-slate-700 bg-transparent px-3 py-2 outline-none"
            />
            <input
              type="number"
              min={10}
              value={needQty}
              onChange={(e) => setNeedQty(Number(e.target.value))}
              className="rounded-xl border border-slate-300/60 dark:border-slate-700 bg-transparent px-3 py-2 font-mono outline-none"
            />
          </div>

          <Button
            className="w-full"
            disabled={busyAction !== null}
            onClick={() =>
              runAction('need', async () => {
                const res = await api.simulateNeeds({
                  centerId: selectedCenterId || undefined,
                  item: needItem,
                  quantityNeeded: needQty,
                  priority: 'critical',
                });
                logEvent('Urgent Need Added', `${res.data.center.name}: ${needQty}x ${needItem}`);
                pushToast({ title: 'Urgent Need Dispatched', description: res.data.center.name, tone: 'success' });
              })
            }
          >
            <Play className="h-4 w-4" />
            {busyAction === 'need' ? 'Coordinating...' : 'Create Urgent Need'}
          </Button>
        </GlassCard>

        {/* Block Road */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Construction className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Block Active Road Corridor</h3>
              <p className="text-[11px] text-slate-400">Blocks an en-route vehicle with debris and triggers live reassignment.</p>
            </div>
          </div>
          <Button
            variant="secondary"
            className="w-full"
            disabled={busyAction !== null}
            onClick={() =>
              runAction('block', async () => {
                await api.simulateBlockRoad();
                logEvent('Roadblock Simulated', 'Blocked active unit and invoked ReplanningAgent.');
                pushToast({ title: 'Roadblock Active', description: 'ReplanningAgent reassigned cargo.', tone: 'warning' });
              })
            }
          >
            <Construction className="h-4 w-4" />
            {busyAction === 'block' ? 'Simulating...' : 'Block Road'}
          </Button>
        </GlassCard>

        {/* Vehicle Breakdown */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Simulate Vehicle Breakdown</h3>
              <p className="text-[11px] text-slate-400">Drops vehicle fuel/status to blocked so backup fleet takes over.</p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full"
            disabled={busyAction !== null}
            onClick={() =>
              runAction('breakdown', async () => {
                await api.simulateBreakdown();
                logEvent('Vehicle Breakdown', 'Unit disabled; ReplanningAgent dispatched backup vehicle.');
                pushToast({ title: 'Breakdown Handled', description: 'Backup unit assigned.', tone: 'info' });
              })
            }
          >
            <Wrench className="h-4 w-4" />
            {busyAction === 'breakdown' ? 'Triggering...' : 'Simulate Breakdown'}
          </Button>
        </GlassCard>
      </div>

      {/* Simulation Execution Log */}
      <GlassCard className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Scenario Execution Log</h2>
          <Button size="sm" variant="outline" onClick={() => setPage('command')}>
            View on Command Map →
          </Button>
        </div>
        {simFeed.length === 0 ? (
          <div className="text-xs text-slate-400 py-4">Trigger any simulation control above to observe live agent reactions.</div>
        ) : (
          <div className="space-y-2">
            {simFeed.map((entry, idx) => (
              <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-800/70 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-bold text-cyan-400 mr-2">{entry.label}</span>
                  <span className="text-slate-400">{entry.detail}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500">{entry.time}</span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

