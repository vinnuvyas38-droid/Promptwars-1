import { useState } from 'react';
import { Building2, Clock, Download, Phone, Send, TrendingDown, Users } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { exportToCsv } from '../lib/exportCsv';
import { api } from '../services/api';
import { useToast } from '../components/ui/ToastProvider';
import { Badge, Button, GlassCard } from '../components/ui/primitives';

export function CentersPage() {
  const { centers, priorityNeeds, predictiveAlerts, refreshAll } = useAppData();
  const { pushToast } = useToast();
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  const handleUrgentDispatch = async (centerId: string, item: string, qty: number) => {
    setDispatchingId(`${centerId}-${item}`);
    try {
      await api.simulateNeeds({
        centerId,
        item,
        quantityNeeded: Math.max(20, qty),
        priority: 'critical',
      });
      await refreshAll();
      pushToast({
        title: 'AI Dispatch Triggered',
        description: `OrderCoordinatorAgent dispatched replenishment for ${item}.`,
        tone: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Dispatch Error', description: (err as Error).message, tone: 'error' });
    } finally {
      setDispatchingId(null);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `reliefgrid-centers-${new Date().toISOString().slice(0, 10)}.csv`,
      centers.map((c) => ({
        name: c.name,
        district: c.district,
        type: c.type,
        population: c.population,
        capacity: c.capacity,
        contactPerson: c.contactPerson,
        needs: c.needs.map((n) => `${n.item} (${n.quantityReceived}/${n.quantityNeeded})`).join('; '),
      }))
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Relief Centers &amp; Predictive Needs</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Composite Priority Scoring Engine &amp; predictive depletion radar across Bengaluru shelters.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      {/* Predictive Depletion Radar */}
      {predictiveAlerts.length > 0 && (
        <GlassCard className="p-5 border-amber-500/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-400">
              <TrendingDown className="h-4 w-4" />
              Predictive Depletion Radar
            </div>
            <Badge tone="amber" pulse>{predictiveAlerts.length} FORECASTS</Badge>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {predictiveAlerts.slice(0, 6).map((p, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <Badge tone={p.severity === 'critical' ? 'rose' : 'amber'}>
                    <Clock className="h-3 w-3" /> ~{p.estimatedHoursLeft}h left
                  </Badge>
                  <span className="font-mono text-[10px] text-slate-400">{p.hourlyConsumptionRate}/hr</span>
                </div>
                <div className="font-semibold">{p.centerName}</div>
                <div className="text-[11px] text-slate-400">{p.forecastMessage}</div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {centers.map((center) => {
          const occupancyPct = Math.min(100, Math.round((center.population / Math.max(1, center.capacity)) * 100));

          return (
            <GlassCard key={center._id} hover className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">{center.name}</h3>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{center.district}</span>
                      <span>·</span>
                      <span className="font-mono uppercase">{center.type}</span>
                    </div>
                  </div>
                </div>
                <Badge tone={occupancyPct >= 85 ? 'rose' : 'cyan'}>
                  <Users className="h-3 w-3" />
                  {occupancyPct}% Full
                </Badge>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-400">Population Occupancy</span>
                  <span>
                    {center.population.toLocaleString()} / {center.capacity.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      occupancyPct >= 85 ? 'bg-rose-500' : 'bg-gradient-to-r from-cyan-400 to-violet-500'
                    }`}
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Supply Fulfillment &amp; Priority Scores
                </div>
                {center.needs.map((need, idx) => {
                  const pct = Math.min(100, Math.round((need.quantityReceived / Math.max(1, need.quantityNeeded)) * 100));
                  const rem = Math.max(0, need.quantityNeeded - need.quantityReceived);
                  const scored = priorityNeeds.find(
                    (pn) => pn.centerId === center._id && pn.item.toLowerCase() === need.item.toLowerCase()
                  );
                  const tone =
                    need.priority === 'critical'
                      ? 'rose'
                      : need.priority === 'high'
                      ? 'amber'
                      : need.priority === 'medium'
                      ? 'cyan'
                      : 'neutral';

                  return (
                    <div key={idx} className="rounded-xl border border-slate-200/50 dark:border-slate-800 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{need.item}</span>
                        <div className="flex items-center gap-1.5">
                          {scored && (
                            <span className="font-mono text-[10px] text-cyan-400 font-bold">
                              Score {scored.priorityScore}/100
                            </span>
                          )}
                          <Badge tone={tone}>{need.priority.toUpperCase()}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                        <span>
                          Received {need.quantityReceived} / {need.quantityNeeded}
                        </span>
                        <span className="text-cyan-400">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {rem > 0 && (
                        <div className="flex justify-end pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={dispatchingId === `${center._id}-${need.item}`}
                            onClick={() => handleUrgentDispatch(center._id, need.item, rem)}
                          >
                            <Send className="h-3 w-3" />
                            Dispatch Remaining ({rem})
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-2 border-t border-slate-200/50 dark:border-slate-800">
                <Phone className="h-3.5 w-3.5 text-cyan-400" />
                <span>{center.contactPerson}</span>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
