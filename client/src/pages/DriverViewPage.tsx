import React, { useMemo, useState } from 'react';
import { Camera, CheckCircle2, MapPin, Navigation, PackageCheck, Truck } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { Badge, Button, EmptyState, GlassCard } from '../components/ui/primitives';

export function DriverViewPage() {
  const { user, vehicles, orders, deliverOrder, focusVehicleOnMap } = useAppData();
  const [recipientName, setRecipientName] = useState('Shelter Relief Officer');
  const [notes, setNotes] = useState('Unloaded and verified intact');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const driverVehicle = useMemo(() => {
    if (user?.vehicleCode) {
      return vehicles.find((v) => v.vehicleId === user.vehicleCode) ?? vehicles.find((v) => v.status === 'enroute');
    }
    return vehicles.find((v) => v.status === 'enroute' || v.status === 'assigned') ?? vehicles[0];
  }, [user, vehicles]);

  const assignedOrder = useMemo(() => {
    if (!driverVehicle) return undefined;
    const ordId =
      typeof driverVehicle.assignedOrderId === 'string'
        ? driverVehicle.assignedOrderId
        : driverVehicle.assignedOrderId?._id;
    return orders.find((o) => o._id === ordId) ?? orders.find((o) => o.status === 'in_transit');
  }, [driverVehicle, orders]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmDelivery = async () => {
    if (!assignedOrder) return;
    setSubmitting(true);
    try {
      await deliverOrder(assignedOrder._id, {
        recipientName,
        notes,
        photoDataUrl: photoDataUrl || undefined,
      });
      setPhotoDataUrl('');
    } finally {
      setSubmitting(false);
    }
  };

  const destCoords = assignedOrder?.route?.geometry?.coordinates?.slice(-1)?.[0];
  const googleMapsUrl = destCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${destCoords[1]},${destCoords[0]}`
    : undefined;

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <Badge tone="cyan" pulse>MOBILE FIELD DRIVER MODE</Badge>
          <h1 className="text-xl font-bold mt-2">
            {driverVehicle ? `${driverVehicle.vehicleId} · ${driverVehicle.driverName}` : 'Field Unit'}
          </h1>
        </div>
        {driverVehicle && (
          <Button size="sm" variant="outline" onClick={() => focusVehicleOnMap(driverVehicle._id)}>
            <MapPin className="h-3.5 w-3.5" /> Live Map
          </Button>
        )}
      </div>

      {!assignedOrder ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="No active delivery assigned"
          description="You are currently standing by. New AI-dispatched relief missions will appear here automatically."
        />
      ) : (
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-base font-bold text-cyan-400">{assignedOrder.orderNumber}</span>
            <Badge tone={assignedOrder.status === 'delivered' ? 'emerald' : 'amber'}>
              {assignedOrder.status.replace('_', ' ').toUpperCase()}
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center font-mono text-xs">
            <div className="rounded-xl bg-slate-900/60 p-3">
              <div className="text-[10px] text-slate-400">DISTANCE</div>
              <div className="font-bold mt-0.5">{assignedOrder.route.distanceKm} km</div>
            </div>
            <div className="rounded-xl bg-slate-900/60 p-3">
              <div className="text-[10px] text-slate-400">ETA</div>
              <div className="font-bold mt-0.5 text-cyan-400">{assignedOrder.route.etaMin} min</div>
            </div>
            <div className="rounded-xl bg-slate-900/60 p-3">
              <div className="text-[10px] text-slate-400">RISK</div>
              <div className="font-bold mt-0.5 text-emerald-400">{assignedOrder.route.riskScore}/100</div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-bold uppercase text-[11px] text-slate-400">Cargo Manifest</div>
            {assignedOrder.items.map((it, idx) => (
              <div key={idx} className="flex justify-between rounded-xl border border-slate-800 p-2.5">
                <span>{it.item}</span>
                <span className="font-mono font-bold text-cyan-400">{it.quantity} {it.unit}</span>
              </div>
            ))}
          </div>

          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 w-full rounded-xl border border-cyan-500/40 bg-cyan-500/10 py-2.5 text-xs font-semibold text-cyan-400 hover:bg-cyan-500/20"
            >
              <Navigation className="h-4 w-4" />
              Open Turn-by-Turn GPS Navigation
            </a>
          )}

          {assignedOrder.status !== 'delivered' && (
            <div className="space-y-3 border-t border-slate-800 pt-4 text-xs">
              <div className="font-bold flex items-center gap-1.5">
                <PackageCheck className="h-4 w-4 text-emerald-400" />
                Delivery Proof &amp; Handover
              </div>

              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Recipient Officer Name"
                className="w-full rounded-xl border border-slate-700 bg-transparent px-3 py-2 outline-none"
              />
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Condition / handover notes"
                className="w-full rounded-xl border border-slate-700 bg-transparent px-3 py-2 outline-none"
              />

              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-600 p-3 cursor-pointer hover:border-cyan-500/50">
                <Camera className="h-4 w-4 text-cyan-400" />
                <span>{photoDataUrl ? 'Photo Attached ✓ (Click to replace)' : 'Attach Handover Photo Proof'}</span>
                <input type="file" accept="image/*" capture="environment" onChange={handlePhotoUpload} className="hidden" />
              </label>

              {photoDataUrl && (
                <img src={photoDataUrl} alt="Delivery proof" className="h-32 w-full object-cover rounded-xl border border-slate-700" />
              )}

              <Button className="w-full" onClick={handleConfirmDelivery} disabled={submitting}>
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Submitting Proof...' : 'Confirm Delivery with Timestamp'}
              </Button>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}

