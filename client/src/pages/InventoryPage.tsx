import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Package, Search } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAppData } from '../context/AppDataContext';
import { exportToCsv } from '../lib/exportCsv';
import { Badge, Button, GlassCard } from '../components/ui/primitives';

export function InventoryPage() {
  const { suppliers } = useAppData();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const flatRows = useMemo(() => {
    const rows: Array<{
      supplierId: string;
      supplierName: string;
      district: string;
      reliabilityScore: number;
      item: string;
      category: string;
      quantity: number;
      unit: string;
      minThreshold: number;
      isLow: boolean;
    }> = [];

    for (const s of suppliers) {
      for (const inv of s.inventory) {
        const isLow = inv.quantity <= inv.minThreshold * 1.4;
        rows.push({
          supplierId: s._id,
          supplierName: s.name,
          district: s.district,
          reliabilityScore: s.reliabilityScore,
          item: inv.item,
          category: inv.category,
          quantity: inv.quantity,
          unit: inv.unit,
          minThreshold: inv.minThreshold,
          isLow,
        });
      }
    }
    return rows;
  }, [suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flatRows.filter((r) => {
      if (category !== 'ALL' && r.category !== category) return false;
      if (lowStockOnly && !r.isLow) return false;
      if (!q) return true;
      return (
        r.item.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q)
      );
    });
  }, [flatRows, search, category, lowStockOnly]);

  const categoryChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of flatRows) {
      map.set(r.category, (map.get(r.category) ?? 0) + r.quantity);
    }
    return Array.from(map.entries()).map(([name, total]) => ({ name: name.toUpperCase(), total }));
  }, [flatRows]);

  const lowCount = useMemo(() => flatRows.filter((r) => r.isLow).length, [flatRows]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Supplier Inventory Network</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time stock levels across {suppliers.length} verified Bengaluru warehouses, pharmacies, and water depots.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => exportToCsv(`reliefgrid-inventory-${new Date().toISOString().slice(0, 10)}.csv`, filtered)}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Badge tone={lowCount > 0 ? 'amber' : 'emerald'}>
            <AlertTriangle className="h-3 w-3" />
            {lowCount} Low-Stock Warnings
          </Badge>
          <Badge tone="cyan">
            <Package className="h-3 w-3" />
            {flatRows.length} Active SKUs
          </Badge>
        </div>
      </div>

      {/* Category Distribution Chart */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold">Total Available Units by Supply Category</h2>
          <span className="text-[11px] font-mono text-slate-400">Live MongoDB Stock</span>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1222',
                  borderColor: 'rgba(148,163,184,0.2)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="total" fill="#06b6d4" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      {/* Filters & Table */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter item, supplier, district..."
              className="rounded-xl border border-slate-300/60 dark:border-slate-700/70 bg-transparent pl-8 pr-3 py-1.5 text-xs outline-none focus:border-cyan-500 w-64"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-300/60 dark:border-slate-700/70 bg-slate-900/40 dark:bg-slate-900 px-3 py-1.5 text-xs outline-none"
            >
              <option value="ALL">All Categories</option>
              <option value="water">Water</option>
              <option value="food">Food</option>
              <option value="medicine">Medicine</option>
              <option value="shelter">Shelter</option>
              <option value="fuel">Fuel</option>
              <option value="hygiene">Hygiene</option>
            </select>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-amber-400"
              />
              Low-stock warnings only
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/60 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-400">
              <tr>
                <th className="py-3 px-3">Item</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Supplier</th>
                <th className="py-3 px-3">District</th>
                <th className="py-3 px-3">Stock</th>
                <th className="py-3 px-3">Reliability</th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40 dark:divide-slate-800/70">
              {filtered.map((row, idx) => (
                <tr key={`${row.supplierId}-${row.item}-${idx}`} className="hover:bg-cyan-500/5">
                  <td className="py-3 px-3 font-semibold">{row.item}</td>
                  <td className="py-3 px-3">
                    <Badge tone="violet">{row.category.toUpperCase()}</Badge>
                  </td>
                  <td className="py-3 px-3">{row.supplierName}</td>
                  <td className="py-3 px-3 text-slate-400">{row.district}</td>
                  <td className="py-3 px-3 font-mono font-bold text-cyan-400">
                    {row.quantity.toLocaleString()} {row.unit}
                  </td>
                  <td className="py-3 px-3 font-mono">{row.reliabilityScore}%</td>
                  <td className="py-3 px-3">
                    <Badge tone={row.isLow ? 'amber' : 'emerald'}>
                      {row.isLow ? 'LOW BUFFER' : 'HEALTHY'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}

