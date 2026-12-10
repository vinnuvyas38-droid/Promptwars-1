import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Building2,
  ClipboardList,
  Compass,
  FlaskConical,
  LayoutDashboard,
  Package,
  Search,
  Settings,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import type { PageId } from '../../types';

interface PaletteItem {
  id: string;
  label: string;
  sublabel: string;
  category: string;
  icon: typeof Compass;
  onSelect: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setPage, vehicles, orders, centers, suppliers, focusVehicleOnMap } = useAppData();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = useCallback(() => {
    setQuery('');
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  const items = useMemo<PaletteItem[]>(() => {
    const pages: Array<{ id: PageId; label: string; sub: string; icon: typeof Compass }> = [
      { id: 'command', label: 'Command Center', sub: 'Live map, vehicles & zones', icon: LayoutDashboard },
      { id: 'agents', label: 'AI Agents', sub: 'Reasoning timeline & status', icon: Bot },
      { id: 'orders', label: 'Orders Board', sub: 'Kanban & dispatch approvals', icon: ClipboardList },
      { id: 'inventory', label: 'Inventory', sub: 'Supplier stocks & alerts', icon: Package },
      { id: 'centers', label: 'Relief Centers', sub: 'Needs & occupancy progress', icon: Building2 },
      { id: 'fleet', label: 'Fleet Tracker', sub: 'Vehicles, fuel & ETAs', icon: Truck },
      { id: 'analytics', label: 'Analytics', sub: 'Deliveries, response & heatmap', icon: Compass },
      { id: 'simulation', label: 'Simulation Lab', sub: 'Trigger floods & scenarios', icon: FlaskConical },
      { id: 'settings', label: 'Settings', sub: 'Thresholds & auto-approval', icon: Settings },
    ];

    const list: PaletteItem[] = pages.map((p) => ({
      id: `page-${p.id}`,
      label: p.label,
      sublabel: p.sub,
      category: 'Pages',
      icon: p.icon,
      onSelect: () => {
        setPage(p.id);
        handleClose();
      },
    }));

    vehicles.forEach((v) =>
      list.push({
        id: `veh-${v._id}`,
        label: `${v.vehicleId} (${v.type})`,
        sublabel: `${v.status.toUpperCase()} · ${v.driverName} · Fuel ${v.fuelLevel}%`,
        category: 'Fleet',
        icon: Truck,
        onSelect: () => {
          focusVehicleOnMap(v._id);
          handleClose();
        },
      })
    );

    orders.forEach((o) =>
      list.push({
        id: `ord-${o._id}`,
        label: o.orderNumber,
        sublabel: `${o.status.toUpperCase()} · ${o.items.map((i) => i.item).join(', ')}`,
        category: 'Orders',
        icon: ClipboardList,
        onSelect: () => {
          setPage('orders');
          handleClose();
        },
      })
    );

    centers.forEach((c) =>
      list.push({
        id: `cen-${c._id}`,
        label: c.name,
        sublabel: `${c.district} · ${c.population} people`,
        category: 'Relief Centers',
        icon: Building2,
        onSelect: () => {
          setPage('centers');
          handleClose();
        },
      })
    );

    suppliers.forEach((s) =>
      list.push({
        id: `sup-${s._id}`,
        label: s.name,
        sublabel: `${s.district} · Reliability ${s.reliabilityScore}%`,
        category: 'Suppliers',
        icon: Warehouse,
        onSelect: () => {
          setPage('inventory');
          handleClose();
        },
      })
    );

    return list;
  }, [vehicles, orders, centers, suppliers, setPage, focusVehicleOnMap, handleClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter((i) => i.label.toLowerCase().includes(q) || i.sublabel.toLowerCase().includes(q) || i.category.toLowerCase().includes(q))
      .slice(0, 14);
  }, [items, query]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Global command search"
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl glass-panel shadow-2xl border border-cyan-500/25"
          >
            <div className="flex items-center gap-3 border-b border-slate-200/60 dark:border-slate-800 px-4 py-3.5">
              <Search aria-hidden="true" className="h-4 w-4 text-cyan-400 shrink-0" />
              <input
                ref={inputRef}
                aria-label="Search pages, vehicles, orders, relief centers, and suppliers"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, vehicles, orders, relief centers, suppliers..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close search dialog"
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-300 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-300">
                  No matching entities found.
                </div>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onSelect}
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-cyan-500/10 transition-colors cursor-pointer"
                    >
                      <div aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200/70 dark:bg-slate-800/80 text-cyan-400 shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{item.label}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{item.sublabel}</div>
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-300">
                        {item.category}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
