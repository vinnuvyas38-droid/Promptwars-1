import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Columns3,
  Download,
  HelpCircle,
  Search,
  Table as TableIcon,
  XCircle,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { exportToCsv } from '../lib/exportCsv';
import type { Order } from '../types';
import { OrderDetailDrawer } from '../components/orders/OrderDetailDrawer';
import { Badge, Button, EmptyState, GlassCard } from '../components/ui/primitives';

const COLUMNS: Array<{ key: string; title: string; statuses: Order['status'][] }> = [
  { key: 'proposed', title: 'Proposed / Approval', statuses: ['proposed'] },
  { key: 'dispatched', title: 'Approved & Dispatched', statuses: ['approved', 'dispatched'] },
  { key: 'transit', title: 'In Transit & Rerouted', statuses: ['in_transit', 'rerouted'] },
  { key: 'done', title: 'Delivered / Rejected', statuses: ['delivered', 'failed', 'rejected'] },
];

function priorityTone(p: string) {
  if (p === 'critical') return 'rose';
  if (p === 'high') return 'amber';
  if (p === 'medium') return 'cyan';
  return 'neutral';
}

function statusTone(s: string) {
  if (s === 'delivered') return 'emerald';
  if (s === 'in_transit' || s === 'dispatched') return 'cyan';
  if (s === 'rerouted' || s === 'proposed') return 'amber';
  if (s === 'failed' || s === 'rejected') return 'rose';
  return 'violet';
}

function getEntityName(ref: unknown, fallback: string): string {
  if (ref && typeof ref === 'object' && 'name' in ref) return String((ref as { name: string }).name);
  if (ref && typeof ref === 'object' && 'vehicleId' in ref) return String((ref as { vehicleId: string }).vehicleId);
  return fallback;
}

export function OrdersPage() {
  const { orders, approveOrder, rejectOrder, deliverOrder } = useAppData();
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (priorityFilter !== 'ALL' && o.priority !== priorityFilter) return false;
      if (!q) return true;
      const itemNames = o.items.map((i) => i.item.toLowerCase()).join(' ');
      const dest = getEntityName(o.destinationCenterId, '').toLowerCase();
      return o.orderNumber.toLowerCase().includes(q) || itemNames.includes(q) || dest.includes(q);
    });
  }, [orders, search, priorityFilter]);

  const handleApprove = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await approveOrder(orderId);
      setSelectedOrder(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (orderId: string, reason: string) => {
    setBusyId(orderId);
    try {
      await rejectOrder(orderId, reason);
      setSelectedOrder(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `reliefgrid-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        priority: o.priority,
        supplier: getEntityName(o.supplierId, 'Depot'),
        destination: getEntityName(o.destinationCenterId, 'Center'),
        vehicle: getEntityName(o.vehicleId, 'Unassigned'),
        items: o.items.map((i) => `${i.quantity} ${i.unit} ${i.item}`).join('; '),
        distanceKm: o.route.distanceKm,
        etaMin: o.route.etaMin,
        riskScore: o.route.riskScore,
        createdBy: o.createdBy,
      }))
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Relief Orders Board</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Explainable AI dispatch plans, human-in-the-loop approvals/rejections, and proof of delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search aria-hidden="true" className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Search orders by ID, item, or destination"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order, item, center..."
              className="rounded-xl border border-slate-300/60 dark:border-slate-700/70 bg-transparent pl-8 pr-3 py-1.5 text-xs outline-none focus:border-cyan-500"
            />
          </div>

          <select
            aria-label="Filter orders by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-slate-300/60 dark:border-slate-700/70 bg-slate-900/40 dark:bg-slate-900 px-3 py-1.5 text-xs outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <Button size="sm" variant="outline" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>

          <div role="group" aria-label="Orders view switcher" className="inline-flex rounded-xl border border-slate-300/60 dark:border-slate-700/70 p-0.5">
            <button
              type="button"
              onClick={() => setView('kanban')}
              aria-pressed={view === 'kanban'}
              className={`px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
                view === 'kanban' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
              className={`px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
                view === 'table' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching orders"
          description="Adjust your search query or trigger an urgent need in Simulation Lab."
        />
      ) : view === 'kanban' ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colOrders = filtered.filter((o) => col.statuses.includes(o.status));
            return (
              <div key={col.key} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">{col.title}</span>
                  <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[11px] font-mono text-cyan-400">
                    {colOrders.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colOrders.map((order) => (
                    <GlassCard
                      key={order._id}
                      hover
                      ariaLabel={`Inspect order ${order.orderNumber}`}
                      onClick={() => setSelectedOrder(order)}
                      className="p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-400">{order.orderNumber}</span>
                        <Badge tone={priorityTone(order.priority)}>{order.priority.toUpperCase()}</Badge>
                      </div>

                      <div className="text-xs font-semibold truncate">
                        {getEntityName(order.destinationCenterId, 'Relief Center')}
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        {order.items.map((i) => `${i.quantity} ${i.unit} ${i.item}`).join(', ')}
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono pt-1 border-t border-slate-200/40 dark:border-slate-800">
                        <Badge tone={statusTone(order.status)}>{order.status.replace('_', ' ').toUpperCase()}</Badge>
                        <span className={order.route.riskScore >= 65 ? 'text-rose-400' : 'text-slate-400'}>
                          Risk {order.route.riskScore}/100
                        </span>
                      </div>

                      {order.decisionExplanation && (
                        <div className="flex items-center gap-1 text-[10px] font-mono text-violet-400">
                          <HelpCircle className="h-3 w-3" /> Why this decision? ({order.decisionExplanation.alternativesConsidered.length} alts)
                        </div>
                      )}

                      {order.approvalRequired && order.status === 'proposed' && (
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <Button
                            size="sm"
                            disabled={busyId === order._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleApprove(order._id);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busyId === order._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                            }}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </div>
                      )}
                    </GlassCard>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/60 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-400">
              <tr>
                <th scope="col" className="p-3.5">Order ID</th>
                <th scope="col" className="p-3.5">Destination</th>
                <th scope="col" className="p-3.5">Supplies</th>
                <th scope="col" className="p-3.5">Priority</th>
                <th scope="col" className="p-3.5">Status</th>
                <th scope="col" className="p-3.5">Risk / ETA</th>
                <th scope="col" className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40 dark:divide-slate-800/70">
              {filtered.map((order) => (
                <tr
                  key={order._id}
                  onClick={() => setSelectedOrder(order)}
                  className="hover:bg-cyan-500/5 cursor-pointer"
                >
                  <td className="p-3.5 font-mono font-bold text-cyan-400">{order.orderNumber}</td>
                  <td className="p-3.5 font-medium">{getEntityName(order.destinationCenterId, 'Relief Center')}</td>
                  <td className="p-3.5 text-slate-500 dark:text-slate-300">
                    {order.items.map((i) => `${i.quantity} ${i.item}`).join(', ')}
                  </td>
                  <td className="p-3.5">
                    <Badge tone={priorityTone(order.priority)}>{order.priority.toUpperCase()}</Badge>
                  </td>
                  <td className="p-3.5">
                    <Badge tone={statusTone(order.status)}>{order.status.toUpperCase()}</Badge>
                  </td>
                  <td className="p-3.5 font-mono">
                    Risk {order.route.riskScore} · {order.route.etaMin}m
                  </td>
                  <td className="p-3.5 text-right">
                    {order.approvalRequired && order.status === 'proposed' ? (
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApprove(order._id);
                        }}
                      >
                        Approve
                      </Button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Inspect →</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      <OrderDetailDrawer
        order={selectedOrder}
        busyId={busyId}
        onClose={() => setSelectedOrder(null)}
        onApprove={handleApprove}
        onReject={handleReject}
        onDeliver={deliverOrder}
      />
    </div>
  );
}
