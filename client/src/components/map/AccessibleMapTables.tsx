import type { DisasterZone, Order, Vehicle } from '../../types';
import { GlassCard } from '../ui/primitives';

export function AccessibleMapTables({
  vehicles,
  zones,
  orders,
}: {
  vehicles: Vehicle[];
  zones: DisasterZone[];
  orders: Order[];
}) {
  return (
    <section
      aria-label="Accessible text tables for vehicles, disaster zones, and orders"
      className="h-full w-full overflow-y-auto p-6 pt-28 pb-24 max-w-7xl mx-auto space-y-6"
    >
      <GlassCard className="p-5 overflow-x-auto">
        <h2 className="text-sm font-bold mb-3">Active Vehicles ({vehicles.length})</h2>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Live fleet coordinates, speed, fuel, and status</caption>
          <thead className="border-b border-slate-700/60 text-[11px] font-mono uppercase">
            <tr>
              <th scope="col" className="p-2.5">Vehicle ID</th>
              <th scope="col" className="p-2.5">Type</th>
              <th scope="col" className="p-2.5">Status</th>
              <th scope="col" className="p-2.5">Coordinates</th>
              <th scope="col" className="p-2.5">Speed / Fuel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {vehicles.map((v) => (
              <tr key={v._id}>
                <td className="p-2.5 font-mono font-bold">{v.vehicleId}</td>
                <td className="p-2.5 uppercase">{v.type}</td>
                <td className="p-2.5">{v.status}</td>
                <td className="p-2.5 font-mono">
                  {v.currentLocation.coordinates[1].toFixed(4)}, {v.currentLocation.coordinates[0].toFixed(4)}
                </td>
                <td className="p-2.5 font-mono">{v.speedKmh} km/h · {v.fuelLevel}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassCard>

      <GlassCard className="p-5 overflow-x-auto">
        <h2 className="text-sm font-bold mb-3">Disaster Zones ({zones.length})</h2>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Active hazard and disaster zone polygons</caption>
          <thead className="border-b border-slate-700/60 text-[11px] font-mono uppercase">
            <tr>
              <th scope="col" className="p-2.5">Zone Name</th>
              <th scope="col" className="p-2.5">Type</th>
              <th scope="col" className="p-2.5">Severity</th>
              <th scope="col" className="p-2.5">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {zones.map((z) => (
              <tr key={z._id}>
                <td className="p-2.5 font-semibold">{z.name}</td>
                <td className="p-2.5 uppercase">{z.type}</td>
                <td className="p-2.5 font-mono">{z.severity}/5</td>
                <td className="p-2.5">{z.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassCard>

      <GlassCard className="p-5 overflow-x-auto">
        <h2 className="text-sm font-bold mb-3">Active Relief Orders ({orders.length})</h2>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Active orders and route risk scores</caption>
          <thead className="border-b border-slate-700/60 text-[11px] font-mono uppercase">
            <tr>
              <th scope="col" className="p-2.5">Order</th>
              <th scope="col" className="p-2.5">Status</th>
              <th scope="col" className="p-2.5">Priority</th>
              <th scope="col" className="p-2.5">Distance / ETA</th>
              <th scope="col" className="p-2.5">Risk Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {orders.map((o) => (
              <tr key={o._id}>
                <td className="p-2.5 font-mono font-bold">{o.orderNumber}</td>
                <td className="p-2.5 uppercase">{o.status}</td>
                <td className="p-2.5 uppercase">{o.priority}</td>
                <td className="p-2.5 font-mono">{o.route.distanceKm} km · {o.route.etaMin}m</td>
                <td className="p-2.5 font-mono">{o.route.riskScore}/100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassCard>
    </section>
  );
}

