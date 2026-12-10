import React, { useState } from 'react';
import { Camera, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { formatTimeAgo } from '../../lib/utils';
import type { Order } from '../../types';
import { Badge, Button, Drawer, GlassCard } from '../ui/primitives';

function statusTone(s: string) {
  if (s === 'delivered') return 'emerald';
  if (s === 'in_transit' || s === 'dispatched') return 'cyan';
  if (s === 'rerouted' || s === 'proposed') return 'amber';
  if (s === 'failed' || s === 'rejected') return 'rose';
  return 'violet';
}

export function OrderDetailDrawer({
  order,
  busyId,
  onClose,
  onApprove,
  onReject,
  onDeliver,
}: {
  order: Order | null;
  busyId: string | null;
  onClose: () => void;
  onApprove: (orderId: string) => Promise<void>;
  onReject: (orderId: string, reason: string) => Promise<void>;
  onDeliver: (orderId: string, payload: { recipientName: string; notes: string; photoDataUrl?: string }) => Promise<void>;
}) {
  const [rejectReason, setRejectReason] = useState('');
  const [proofRecipient, setProofRecipient] = useState('Center Officer');
  const [proofPhoto, setProofPhoto] = useState('');

  const handleProofFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProofPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Drawer
      open={Boolean(order)}
      onClose={onClose}
      title={order?.orderNumber ?? 'Order Details'}
      subtitle={order ? `Created by ${order.createdBy} · ${formatTimeAgo(order.createdAt)}` : ''}
    >
      {order && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <GlassCard className="p-3">
              <div className="text-slate-400 text-[10px]">DISTANCE</div>
              <div className="font-mono text-base font-bold mt-0.5">{order.route.distanceKm} km</div>
            </GlassCard>
            <GlassCard className="p-3">
              <div className="text-slate-400 text-[10px]">EST. ETA</div>
              <div className="font-mono text-base font-bold mt-0.5">{order.route.etaMin} min</div>
            </GlassCard>
            <GlassCard className="p-3">
              <div className="text-slate-400 text-[10px]">RISK SCORE</div>
              <div className={`font-mono text-base font-bold mt-0.5 ${order.route.riskScore >= 65 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {order.route.riskScore}/100
              </div>
            </GlassCard>
          </div>

          {order.decisionExplanation && (
            <GlassCard className="p-4 border-violet-500/30 bg-violet-500/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5 text-violet-300">
                  <HelpCircle aria-hidden="true" className="h-4 w-4" /> Why this decision?
                </span>
                <Badge tone="violet">Priority {order.decisionExplanation.priorityScore}/100</Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">
                {order.decisionExplanation.summary}
              </p>
              {order.decisionExplanation.alternativesConsidered?.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-[10px] font-mono uppercase text-slate-400">Alternatives Evaluated &amp; Rejected</div>
                  {order.decisionExplanation.alternativesConsidered.map((alt, i) => (
                    <div key={i} className="rounded-xl bg-slate-950/60 p-2.5 space-y-1 border border-slate-800/80">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{alt.supplierName}</span>
                        <span className="font-mono text-[10px] text-rose-400">
                          Risk {alt.riskScore} · Match {alt.matchScore}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{alt.rejectedReason}</div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          )}

          {order.approvalRequired && order.status === 'proposed' && (
            <GlassCard className="p-4 border-amber-500/30 bg-amber-500/5 space-y-3">
              <div className="font-bold text-amber-300">Human Command Sign-Off Required</div>
              <input
                aria-label="Rejection reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Optional rejection reason (e.g. Bridge submerged)..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/50 px-3 py-2 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => onApprove(order._id)} disabled={busyId === order._id}>
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </Button>
                <Button
                  variant="danger"
                  onClick={() => onReject(order._id, rejectReason.trim() || 'Corridor hazard exceeds acceptable safety threshold')}
                  disabled={busyId === order._id}
                >
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
              </div>
            </GlassCard>
          )}

          {order.deliveryProof?.confirmedAt ? (
            <GlassCard className="p-4 border-emerald-500/30 bg-emerald-500/5 space-y-2">
              <div className="font-bold text-emerald-400">Verified Delivery Proof</div>
              <div className="text-[11px]">
                Signed by: <span className="font-semibold">{order.deliveryProof.recipientName}</span> ·{' '}
                <span className="font-mono">{new Date(order.deliveryProof.confirmedAt).toLocaleString()}</span>
              </div>
              {order.deliveryProof.photoDataUrl && (
                <img
                  src={order.deliveryProof.photoDataUrl}
                  alt="Delivery proof"
                  className="h-36 w-full object-cover rounded-xl border border-slate-700"
                />
              )}
            </GlassCard>
          ) : (
            ['in_transit', 'dispatched', 'rerouted'].includes(order.status) && (
              <GlassCard className="p-4 space-y-2.5">
                <div className="font-bold">Confirm Delivery with Proof</div>
                <input
                  aria-label="Recipient officer name"
                  value={proofRecipient}
                  onChange={(e) => setProofRecipient(e.target.value)}
                  placeholder="Recipient Officer Name"
                  className="w-full rounded-xl border border-slate-700 bg-transparent px-3 py-1.5 outline-none"
                />
                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 p-2.5 cursor-pointer hover:border-cyan-500/50">
                  <Camera className="h-4 w-4 text-cyan-400" />
                  <span>{proofPhoto ? 'Photo Attached ✓' : 'Upload Handover Photo'}</span>
                  <input type="file" accept="image/*" onChange={handleProofFile} className="hidden" />
                </label>
                <Button
                  size="sm"
                  className="w-full"
                  onClick={async () => {
                    await onDeliver(order._id, {
                      recipientName: proofRecipient,
                      notes: 'Verified via Command Center',
                      photoDataUrl: proofPhoto || undefined,
                    });
                    setProofPhoto('');
                    onClose();
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Delivered with Proof
                </Button>
              </GlassCard>
            )
          )}

          <div className="space-y-2">
            <div className="font-bold uppercase tracking-wider text-[11px] text-slate-400">Execution Timeline</div>
            <div className="space-y-2.5 border-l-2 border-cyan-500/30 pl-4 ml-1.5">
              {order.timeline.map((entry, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <Badge tone={statusTone(entry.status)}>{entry.status.toUpperCase()}</Badge>
                    <span className="font-mono text-[10px] text-slate-400">{formatTimeAgo(entry.time)}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{entry.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

