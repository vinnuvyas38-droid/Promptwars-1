import { lazy, Suspense, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  Map as MapIcon,
  Navigation,
  PackageCheck,
  ShieldAlert,
  Table as TableIcon,
  Truck,
  Users,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { t } from '../i18n/translations';
import type { MapLayers } from '../components/map/CommandMap';
import { AccessibleMapTables } from '../components/map/AccessibleMapTables';
import { AnimatedCounter, Badge, Button, GlassCard, Skeleton } from '../components/ui/primitives';
import { formatTimeAgo } from '../lib/utils';

const CommandMap = lazy(() => import('../components/map/CommandMap').then((m) => ({ default: m.CommandMap })));

export function CommandCenterPage() {
  const { orders, vehicles, zones, centers, alerts, agentLogs, acknowledgeAlert, setPage, language } = useAppData();

  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const [layers, setLayers] = useState<MapLayers>({
    zones: true,
    routes: true,
    vehicles: true,
    suppliers: true,
    centers: true,
  });
  const [showLayersMenu, setShowLayersMenu] = useState(false);

  const activeOrders = useMemo(
    () => orders.filter((o) => !['delivered', 'failed', 'rejected'].includes(o.status)).length,
    [orders]
  );
  const enrouteVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'enroute' || v.status === 'assigned').length,
    [vehicles]
  );
  const activeZones = useMemo(() => zones.filter((z) => z.active).length, [zones]);
  const peopleServed = useMemo(() => centers.reduce((sum, c) => sum + c.population, 0), [centers]);
  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.acknowledged).slice(0, 4), [alerts]);

  const toggleLayer = (key: keyof MapLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="relative h-[calc(100vh-4rem)] w-full overflow-hidden">
      <h1 className="sr-only">ReliefGrid Command Center Map and Live Telemetry</h1>

      {viewMode === 'map' ? (
        <section aria-label="Interactive Bengaluru disaster and fleet map" className="h-full w-full">
          <Suspense fallback={<Skeleton className="h-full w-full rounded-none" />}>
            <CommandMap layers={layers} className="h-full w-full z-0" />
          </Suspense>
        </section>
      ) : (
        <AccessibleMapTables vehicles={vehicles} zones={zones} orders={orders} />
      )}

      {/* Floating Top KPI Glass Cards */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-[400] grid grid-cols-2 lg:grid-cols-4 gap-3 max-w-5xl">
        <GlassCard className="pointer-events-auto p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">{t(language, 'kpi.activeOrders')}</div>
            <div className="text-2xl font-bold mt-0.5 text-cyan-600 dark:text-cyan-400">
              <AnimatedCounter value={activeOrders} />
            </div>
          </div>
          <div aria-hidden="true" className="h-10 w-10 rounded-xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center">
            <PackageCheck className="h-5 w-5" />
          </div>
        </GlassCard>

        <GlassCard className="pointer-events-auto p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">{t(language, 'kpi.vehiclesEnroute')}</div>
            <div className="text-2xl font-bold mt-0.5 text-violet-600 dark:text-violet-400">
              <AnimatedCounter value={enrouteVehicles} />
            </div>
          </div>
          <div aria-hidden="true" className="h-10 w-10 rounded-xl bg-violet-500/15 text-violet-500 flex items-center justify-center">
            <Truck className="h-5 w-5" />
          </div>
        </GlassCard>

        <GlassCard className="pointer-events-auto p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">{t(language, 'kpi.activeZones')}</div>
            <div className="text-2xl font-bold mt-0.5 text-rose-600 dark:text-rose-400">
              <AnimatedCounter value={activeZones} />
            </div>
          </div>
          <div aria-hidden="true" className="h-10 w-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="h-5 w-5" />
          </div>
        </GlassCard>

        <GlassCard className="pointer-events-auto p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">{t(language, 'kpi.peopleServed')}</div>
            <div className="text-2xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
              <AnimatedCounter value={peopleServed} />
            </div>
          </div>
          <div aria-hidden="true" className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
        </GlassCard>
      </div>

      {/* Top-Right Controls: Map/Table Toggle + Layers */}
      <div className="absolute top-4 right-4 z-[400] flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="glass-panel"
            aria-label={viewMode === 'map' ? 'Switch to accessible data table view' : 'Switch to interactive map view'}
            onClick={() => setViewMode((m) => (m === 'map' ? 'table' : 'map'))}
          >
            {viewMode === 'map' ? <TableIcon className="h-4 w-4 text-cyan-400" /> : <MapIcon className="h-4 w-4 text-cyan-400" />}
            {viewMode === 'map' ? 'Table View' : 'Map View'}
          </Button>

          {viewMode === 'map' && (
            <Button
              size="sm"
              variant="secondary"
              className="glass-panel"
              aria-expanded={showLayersMenu}
              onClick={() => setShowLayersMenu((v) => !v)}
            >
              <Layers className="h-4 w-4 text-cyan-400" />
              Layers
            </Button>
          )}
        </div>

        {showLayersMenu && viewMode === 'map' && (
          <GlassCard className="p-3 w-48 space-y-2 text-xs shadow-2xl">
            <div className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-300">Visibility</div>
            {(
              [
                ['vehicles', 'Live Vehicles'],
                ['zones', 'Disaster Zones'],
                ['routes', 'Risk Routes'],
                ['suppliers', 'Suppliers'],
                ['centers', 'Relief Centers'],
              ] as Array<[keyof MapLayers, string]>
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between cursor-pointer py-0.5">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggleLayer(key)}
                  className="accent-cyan-400 h-3.5 w-3.5 cursor-pointer"
                />
              </label>
            ))}
          </GlassCard>
        )}
      </div>

      {/* Bottom-Left Floating Agent Reasoning Ticker */}
      <div aria-live="polite" className="hidden md:block absolute bottom-4 left-4 z-[400] w-96 max-w-[calc(100vw-2rem)]">
        <GlassCard className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Navigation aria-hidden="true" className="h-3.5 w-3.5 text-cyan-400" />
              Latest AI Decision
            </div>
            <button
              type="button"
              onClick={() => setPage('agents')}
              className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View Feed →
            </button>
          </div>
          {agentLogs[0] ? (
            <div className="text-xs space-y-1">
              <div className="flex items-center justify-between">
                <Badge tone="cyan">{agentLogs[0].agent}</Badge>
                <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  {formatTimeAgo(agentLogs[0].timestamp)}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-200 line-clamp-2 leading-relaxed">
                {agentLogs[0].reasoning}
              </p>
            </div>
          ) : (
            <div className="text-[11px] text-slate-600 dark:text-slate-300">Agents standing by...</div>
          )}
        </GlassCard>
      </div>

      {/* Bottom-Right Floating Alerts & Accessible Route Legend */}
      <div aria-live="polite" className="absolute bottom-4 right-4 z-[400] w-80 max-w-[calc(100vw-2rem)] space-y-2.5">
        {unreadAlerts.length > 0 && (
          <GlassCard className="p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                Priority Alerts ({unreadAlerts.length})
              </span>
              <button
                type="button"
                onClick={() => setPage('orders')}
                className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Orders →
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {unreadAlerts.map((a) => (
                <div
                  key={a._id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-rose-500/10 border border-rose-500/25 p-2 text-[11px]"
                >
                  <span className="leading-snug line-clamp-2">{a.message}</span>
                  <button
                    type="button"
                    aria-label={`Acknowledge alert: ${a.message}`}
                    onClick={() => acknowledgeAlert(a._id)}
                    className="text-emerald-500 hover:text-emerald-400 shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        <GlassCard className="px-3.5 py-2 flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1">
            <CheckCircle2 aria-hidden="true" className="h-3 w-3 text-emerald-500" /> Low (&lt;35)
          </span>
          <span className="flex items-center gap-1">
            <AlertTriangle aria-hidden="true" className="h-3 w-3 text-amber-500" /> Mod (35–64)
          </span>
          <span className="flex items-center gap-1">
            <ShieldAlert aria-hidden="true" className="h-3 w-3 text-rose-500" /> High (65+)
          </span>
        </GlassCard>
      </div>
    </div>
  );
}
