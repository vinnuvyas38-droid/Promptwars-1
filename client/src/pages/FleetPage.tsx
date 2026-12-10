import { useMemo, useState } from 'react';
import { Crosshair, Download, Droplets, Fuel, Gauge, Truck } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { exportToCsv } from '../lib/exportCsv';
import { Badge, Button, GlassCard } from '../components/ui/primitives';

export function FleetPage() {
  const { vehicles, orders, focusVehicleOnMap } = useAppData();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return vehicles;
    return vehicles.filter((v) => v.status === statusFilter);
  }, [vehicles, statusFilter]);

  const orderLookup = useMemo(() => {
    const map = new Map<string, { orderNumber: string; etaMin: number }>();
    for (const o of orders) {
      map.set(o._id, { orderNumber: o.orderNumber, etaMin: o.route?.etaMin ?? 0 });
    }
    return map;
  }, [orders]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fleet Telemetry &amp; Assets</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live GPS units across Bengaluru. Click any vehicle to focus its coordinates on the Command Map.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              exportToCsv(
                `reliefgrid-fleet-${new Date().toISOString().slice(0, 10)}.csv`,
                filtered.map((v) => ({
                  vehicleId: v.vehicleId,
                  type: v.type,
                  status: v.status,
                  driver: v.driverName,
                  capacityKg: v.capacityKg,
                  fuelLevel: v.fuelLevel,
                  speedKmh: v.speedKmh,
                  canCrossFlood: v.canCrossFlood,
                }))
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          {['ALL', 'enroute', 'assigned', 'idle', 'blocked', 'delivered'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  : 'glass-panel text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((v) => {
          const orderId =
            typeof v.assignedOrderId === 'string'
              ? v.assignedOrderId
              : v.assignedOrderId?._id;
          const ordInfo = orderId ? orderLookup.get(orderId) : undefined;
          const tone =
            v.status === 'blocked'
              ? 'rose'
              : v.status === 'enroute'
              ? 'cyan'
              : v.status === 'assigned'
              ? 'violet'
              : v.status === 'idle'
              ? 'emerald'
              : 'neutral';

          return (
            <GlassCard key={v._id} hover className="p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold">{v.vehicleId}</div>
                    <div className="text-[11px] text-slate-400">
                      {v.type.toUpperCase()} · {v.capacityKg} kg · {v.driverName}
                    </div>
                  </div>
                </div>
                <Badge tone={tone} pulse={v.status === 'enroute' || v.status === 'blocked'}>
                  {v.status.toUpperCase()}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                <div className="rounded-xl bg-slate-200/40 dark:bg-slate-900/60 p-2">
                  <div className="text-slate-400 flex items-center gap-1 text-[10px]">
                    <Fuel className="h-3 w-3" /> FUEL
                  </div>
                  <div className={`font-bold mt-0.5 ${v.fuelLevel < 25 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {v.fuelLevel}%
                  </div>
                </div>

                <div className="rounded-xl bg-slate-200/40 dark:bg-slate-900/60 p-2">
                  <div className="text-slate-400 flex items-center gap-1 text-[10px]">
                    <Gauge className="h-3 w-3" /> SPEED
                  </div>
                  <div className="font-bold mt-0.5">{v.speedKmh} km/h</div>
                </div>

                <div className="rounded-xl bg-slate-200/40 dark:bg-slate-900/60 p-2">
                  <div className="text-slate-400 text-[10px]">ETA</div>
                  <div className="font-bold mt-0.5 text-cyan-400">
                    {ordInfo ? `${ordInfo.etaMin}m` : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {v.canCrossFlood && (
                    <Badge tone="emerald">
                      <Droplets className="h-3 w-3" /> Flood-Capable
                    </Badge>
                  )}
                  {ordInfo && (
                    <span className="font-mono text-[10px] text-violet-400">{ordInfo.orderNumber}</span>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={() => focusVehicleOnMap(v._id)}>
                  <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
                  Focus Map
                </Button>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}

