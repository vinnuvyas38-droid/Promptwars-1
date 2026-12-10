import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import { Badge, GlassCard } from '../components/ui/primitives';

const PIE_COLORS = ['#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8'];

export function AnalyticsPage() {
  const { orders, zones, centers } = useAppData();

  const timelineData = useMemo(
    () => [
      { window: '06:00', deliveries: 4, etaAvg: 24 },
      { window: '07:00', deliveries: 7, etaAvg: 21 },
      { window: '08:00', deliveries: 11, etaAvg: 19 },
      { window: '09:00', deliveries: 14, etaAvg: 17 },
      { window: '10:00', deliveries: orders.filter((o) => o.status === 'delivered').length + 12, etaAvg: 15 },
    ],
    [orders]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.items) {
        const cat = (item.category || 'relief').toUpperCase();
        map.set(cat, (map.get(cat) ?? 0) + item.quantity);
      }
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const responseByPriority = useMemo(() => {
    const groups: Record<string, { totalEta: number; count: number }> = {
      critical: { totalEta: 0, count: 0 },
      high: { totalEta: 0, count: 0 },
      medium: { totalEta: 0, count: 0 },
      low: { totalEta: 0, count: 0 },
    };
    for (const o of orders) {
      const g = groups[o.priority];
      if (g) {
        g.totalEta += o.route?.etaMin ?? 18;
        g.count++;
      }
    }
    return Object.entries(groups).map(([priority, v]) => ({
      priority: priority.toUpperCase(),
      avgEtaMin: v.count > 0 ? Math.round(v.totalEta / v.count) : 18,
    }));
  }, [orders]);

  const districtHeatmap = useMemo(() => {
    const districts = Array.from(new Set(centers.map((c) => c.district)));
    return districts.map((district) => {
      const matchingZones = zones.filter((z) => z.active && z.name.toLowerCase().includes(district.split(' ')[0].toLowerCase()));
      const maxSeverity = matchingZones.reduce((m, z) => Math.max(m, z.severity), 1);
      const centerCount = centers.filter((c) => c.district === district).length;
      const riskIdx = Math.min(98, maxSeverity * 18 + centerCount * 6);
      return { district, riskIdx, activeHazards: matchingZones.length };
    });
  }, [centers, zones]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Operations Analytics</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Throughput, dispatch response latency, supply mix, and corridor risk telemetry.
          </p>
        </div>
        <Badge tone="cyan">LIVE TELEMETRY</Badge>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h2 className="text-sm font-bold mb-4">Deliveries Over Time</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData}>
                <defs>
                  <linearGradient id="cyanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="window" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1222', borderRadius: 12, borderColor: '#1e293b' }} />
                <Area type="monotone" dataKey="deliveries" stroke="#06b6d4" strokeWidth={2.5} fill="url(#cyanFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="text-sm font-bold mb-4">Average Route ETA by Priority (min)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={responseByPriority}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="priority" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1222', borderRadius: 12, borderColor: '#1e293b' }} />
                <Bar dataKey="avgEtaMin" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="text-sm font-bold mb-4">Supplies Dispatched by Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {categoryBreakdown.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0b1222', borderRadius: 12, borderColor: '#1e293b' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">District Corridor Risk Heatmap</h2>
            <span className="text-[11px] font-mono text-slate-400">0–100 Index</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {districtHeatmap.map((cell) => {
              const bg =
                cell.riskIdx >= 65
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  : cell.riskIdx >= 35
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';

              return (
                <div key={cell.district} className={`rounded-xl border p-3.5 ${bg}`}>
                  <div className="text-xs font-bold">{cell.district}</div>
                  <div className="font-mono text-xl font-extrabold mt-1">{cell.riskIdx}</div>
                  <div className="text-[10px] font-mono opacity-80 mt-0.5">
                    {cell.activeHazards} active hazard(s)
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

