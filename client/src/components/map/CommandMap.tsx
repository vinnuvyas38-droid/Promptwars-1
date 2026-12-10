import { memo, useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polygon, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { useAppData } from '../../context/AppDataContext';
import { riskColor } from '../../lib/utils';
import type { Vehicle } from '../../types';

export interface MapLayers {
  zones: boolean;
  routes: boolean;
  vehicles: boolean;
  suppliers: boolean;
  centers: boolean;
}

const BENGALURU_CENTER: [number, number] = [12.965, 77.61];

function MapFocusController({
  focusedVehicle,
  onFocused,
}: {
  focusedVehicle: Vehicle | undefined;
  onFocused: () => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (focusedVehicle?.currentLocation?.coordinates) {
      const [lng, lat] = focusedVehicle.currentLocation.coordinates;
      map.flyTo([lat, lng], 14, { duration: 0.9 });
      onFocused();
    }
  }, [focusedVehicle, map, onFocused]);

  return null;
}

function createVehicleDivIcon(vehicle: Vehicle, isFocused: boolean): L.DivIcon {
  const statusColor =
    vehicle.status === 'blocked'
      ? '#f43f5e'
      : vehicle.status === 'enroute'
      ? '#06b6d4'
      : vehicle.status === 'assigned'
      ? '#8b5cf6'
      : '#10b981';

  const glyph =
    vehicle.type === 'drone'
      ? '✦'
      : vehicle.type === 'boat'
      ? '⛵'
      : vehicle.type === 'bike'
      ? '⚡'
      : vehicle.type === 'van'
      ? 'V'
      : 'T';

  const ring = isFocused ? 'box-shadow: 0 0 0 6px rgba(6,182,212,0.4), 0 4px 14px rgba(0,0,0,0.6);' : 'box-shadow: 0 4px 12px rgba(0,0,0,0.55);';

  return L.divIcon({
    className: 'custom-vehicle-icon',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `
      <div style="
        width: 30px; height: 30px; border-radius: 9999px;
        background: #0b1222; border: 2.5px solid ${statusColor};
        color: #f8fafc; font-family: 'JetBrains Mono', monospace;
        font-size: 11px; font-weight: 700;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.35s ease;
        ${ring}
      ">
        ${glyph}
      </div>
    `,
  });
}

function createPinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-pin-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `
      <div style="
        width: 24px; height: 24px; border-radius: 8px;
        background: ${color}; border: 2px solid rgba(255,255,255,0.85);
        color: #fff; font-family: 'JetBrains Mono', monospace;
        font-size: 10px; font-weight: 700;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.45);
      ">${label}</div>
    `,
  });
}

export const CommandMap = memo(function CommandMap({
  layers = { zones: true, routes: true, vehicles: true, suppliers: true, centers: true },
  miniPreview = false,
  className = 'h-full w-full',
}: {
  layers?: MapLayers;
  miniPreview?: boolean;
  className?: string;
}) {
  const {
    theme,
    suppliers,
    vehicles,
    vehicleTrails,
    centers,
    zones,
    orders,
    focusedVehicleId,
    clearFocusedVehicle,
  } = useAppData();

  const tileUrl =
    theme === 'dark'
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

  const focusedVehicle = useMemo(
    () => vehicles.find((v) => v._id === focusedVehicleId),
    [vehicles, focusedVehicleId]
  );

  const supplierIcon = useMemo(() => createPinIcon('#0891b2', 'S'), []);
  const centerIcon = useMemo(() => createPinIcon('#7c3aed', '+'), []);

  return (
    <MapContainer
      center={BENGALURU_CENTER}
      zoom={miniPreview ? 11 : 12}
      zoomControl={!miniPreview}
      dragging={!miniPreview}
      scrollWheelZoom={!miniPreview}
      className={className}
    >
      <TileLayer
        attribution='&copy; OpenStreetMap &copy; CARTO'
        url={tileUrl}
      />

      <MapFocusController focusedVehicle={focusedVehicle} onFocused={clearFocusedVehicle} />

      {/* Disaster Zones (pulsing polygons) */}
      {layers.zones &&
        zones
          .filter((z) => z.active)
          .map((zone) => {
            const positions = (zone.polygon?.coordinates?.[0] || []).map(
              ([lng, lat]) => [lat, lng] as [number, number]
            );
            if (positions.length < 3) return null;
            const zoneColor = zone.severity >= 4 ? '#f43f5e' : '#f59e0b';

            return (
              <Polygon
                key={zone._id}
                positions={positions}
                pathOptions={{
                  color: zoneColor,
                  weight: 2,
                  fillColor: zoneColor,
                  className: 'disaster-zone-pulse',
                }}
              >
                <Popup>
                  <div className="space-y-1 text-xs min-w-[200px]">
                    <div className="font-bold text-rose-400">{zone.name}</div>
                    <div className="font-mono text-[11px]">
                      Type: {zone.type.toUpperCase()} · Severity {zone.severity}/5
                    </div>
                    <p className="text-[11px] opacity-85">{zone.description}</p>
                    <div className="font-mono text-[10px] opacity-70">
                      Rain: {zone.rainfallMm}mm · Wind: {zone.windKmh}km/h
                    </div>
                  </div>
                </Popup>
              </Polygon>
            );
          })}

      {/* Risk-colored Order Routes */}
      {layers.routes &&
        orders
          .filter((o) => o.status !== 'delivered' && o.route?.geometry?.coordinates?.length >= 2)
          .map((order) => {
            const positions = order.route.geometry.coordinates.map(
              ([lng, lat]) => [lat, lng] as [number, number]
            );
            const color = riskColor(order.route.riskScore);
            return (
              <Polyline
                key={order._id}
                positions={positions}
                pathOptions={{
                  color,
                  weight: order.status === 'in_transit' ? 4 : 2.5,
                  opacity: 0.85,
                  dashArray: order.status === 'proposed' || order.status === 'rerouted' ? '7 6' : undefined,
                }}
              >
                <Popup>
                  <div className="space-y-1 text-xs min-w-[190px]">
                    <div className="font-mono font-bold">{order.orderNumber}</div>
                    <div>Status: <span className="font-semibold uppercase">{order.status}</span></div>
                    <div className="font-mono text-[11px]">
                      {order.route.distanceKm} km · ETA {order.route.etaMin} min · Risk {order.route.riskScore}/100
                    </div>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

      {/* Vehicle Breadcrumb Trails */}
      {layers.vehicles &&
        Object.entries(vehicleTrails).map(([vehId, pts]) =>
          pts.length >= 2 ? (
            <Polyline
              key={`trail-${vehId}`}
              positions={pts}
              pathOptions={{ color: '#22d3ee', weight: 2, opacity: 0.45, dashArray: '3 5' }}
            />
          ) : null
        )}

      {/* Suppliers */}
      {layers.suppliers &&
        suppliers.map((sup) => (
          <Marker
            key={sup._id}
            position={[sup.location.coordinates[1], sup.location.coordinates[0]]}
            icon={supplierIcon}
          >
            <Popup>
              <div className="space-y-1 text-xs min-w-[200px]">
                <div className="font-bold text-cyan-400">{sup.name}</div>
                <div className="text-[11px] opacity-80">{sup.address}</div>
                <div className="font-mono text-[11px]">
                  Reliability: {sup.reliabilityScore}% · {sup.inventory.length} SKUs
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

      {/* Relief Centers */}
      {layers.centers &&
        centers.map((center) => (
          <Marker
            key={center._id}
            position={[center.location.coordinates[1], center.location.coordinates[0]]}
            icon={centerIcon}
          >
            <Popup>
              <div className="space-y-1 text-xs min-w-[210px]">
                <div className="font-bold text-violet-400">{center.name}</div>
                <div className="font-mono text-[11px]">
                  Pop: {center.population}/{center.capacity} · {center.district}
                </div>
                <div className="text-[11px] opacity-85">
                  Active Needs: {center.needs.length} items
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

      {/* Live Vehicles */}
      {layers.vehicles &&
        vehicles.map((veh) => (
          <Marker
            key={veh._id}
            position={[veh.currentLocation.coordinates[1], veh.currentLocation.coordinates[0]]}
            icon={createVehicleDivIcon(veh, veh._id === focusedVehicleId)}
          >
            <Popup>
              <div className="space-y-1 text-xs min-w-[195px]">
                <div className="font-mono font-bold text-cyan-400">{veh.vehicleId}</div>
                <div className="text-[11px]">
                  {veh.type.toUpperCase()} · {veh.driverName}
                </div>
                <div className="font-mono text-[11px]">
                  Status: {veh.status.toUpperCase()} · {veh.speedKmh} km/h · Fuel {veh.fuelLevel}%
                </div>
                {veh.canCrossFlood && (
                  <div className="text-[10px] font-semibold text-emerald-400">Flood-Capable Unit</div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
    </MapContainer>
  );
});

