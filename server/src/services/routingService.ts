import { env } from '../config/env';
import { haversineDistanceKm } from '../utils/geo';

export interface ZoneGeometryLike {
  _id?: unknown;
  name?: string;
  type: string;
  severity: number;
  active?: boolean;
  polygon: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface RouteCandidate {
  coordinates: [number, number][]; // [lng, lat]
  distanceKm: number;
  etaMin: number;
  riskScore: number;
  intersectedZones: string[];
  isDetour: boolean;
  source: 'osrm' | 'synthetic-detour';
}

const routeCache = new Map<string, { routes: [number, number][][]; distanceKm: number; durationMin: number; expiresAt: number }>();
const CACHE_TTL_MS = 2 * 60 * 1000;

/** Ray-casting point-in-polygon check for [lng, lat] */
export function pointInPolygon(point: [number, number], ring: number[][]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Distance from point P to segment AB in approximate km */
function pointToSegmentDistanceKm(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return haversineDistanceKm(p[0], p[1], a[0], a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  const proj: [number, number] = [a[0] + t * dx, a[1] + t * dy];
  return haversineDistanceKm(p[0], p[1], proj[0], proj[1]);
}

function getPolygonCentroid(ring: number[][]): [number, number] {
  const n = Math.max(1, ring.length - 1);
  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < n; i++) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return [sumLng / n, sumLat / n];
}

/** Checks whether a route polyline intersects or passes dangerously close to a DisasterZone polygon */
export function evaluateRouteRisk(
  coordinates: [number, number][],
  zones: ZoneGeometryLike[],
  canCrossFlood = false
): { riskScore: number; intersectedZones: string[] } {
  if (coordinates.length < 2) return { riskScore: 0, intersectedZones: [] };

  let risk = 8; // Base urban road risk
  const intersectedZones: string[] = [];

  for (const zone of zones) {
    if (zone.active === false) continue;
    const ring = zone.polygon?.coordinates?.[0];
    if (!ring || ring.length < 4) continue;

    let hits = 0;
    let nearBufferHits = 0;

    // Sample vertices and midpoints along segments
    for (let i = 0; i < coordinates.length; i++) {
      const pt = coordinates[i];
      if (pointInPolygon(pt, ring)) {
        hits++;
      } else {
        for (let k = 0; k < ring.length - 1; k++) {
          if (pointToSegmentDistanceKm(pt, ring[k] as [number, number], ring[k + 1] as [number, number]) < 0.45) {
            nearBufferHits++;
            break;
          }
        }
      }

      if (i < coordinates.length - 1) {
        const next = coordinates[i + 1];
        const mid: [number, number] = [(pt[0] + next[0]) / 2, (pt[1] + next[1]) / 2];
        if (pointInPolygon(mid, ring)) {
          hits++;
        }
      }
    }

    if (hits > 0) {
      const zoneId = String(zone._id ?? zone.name ?? 'zone');
      intersectedZones.push(zoneId);
      const severityWeight = zone.severity * 15;
      const floodMitigation = canCrossFlood && zone.type === 'flood' ? 0.55 : 1;
      risk += Math.round((severityWeight + Math.min(20, hits * 6)) * floodMitigation);
    } else if (nearBufferHits > 0) {
      risk += Math.round(zone.severity * 3.5);
    }
  }

  return {
    riskScore: Math.min(100, Math.max(0, risk)),
    intersectedZones,
  };
}

function buildFallbackCoordinates(from: [number, number], to: [number, number], waypoint?: [number, number]): [number, number][] {
  if (!waypoint) {
    const mid: [number, number] = [
      Number(((from[0] + to[0]) / 2).toFixed(6)),
      Number(((from[1] + to[1]) / 2).toFixed(6)),
    ];
    return [from, mid, to];
  }
  return [from, waypoint, to];
}

function computeLineDistanceKm(coords: [number, number][]): number {
  let dist = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    dist += haversineDistanceKm(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]);
  }
  return Number(dist.toFixed(2));
}

async function fetchOsrmRoute(waypoints: [number, number][]): Promise<{
  routes: { coordinates: [number, number][]; distanceKm: number; durationMin: number }[];
  source: 'osrm' | 'synthetic-detour';
}> {
  const coordStr = waypoints.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
  const cached = routeCache.get(coordStr);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      routes: cached.routes.map((coords) => ({
        coordinates: coords,
        distanceKm: cached.distanceKm,
        durationMin: cached.durationMin,
      })),
      source: 'osrm',
    };
  }

  try {
    const url = `${env.OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=simplified&geometries=geojson&alternatives=true`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const json = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }>;
    };

    if (!json.routes || json.routes.length === 0) {
      throw new Error('OSRM returned 0 routes');
    }

    const mapped = json.routes.map((r) => ({
      coordinates: r.geometry.coordinates,
      distanceKm: Number((r.distance / 1000).toFixed(2)),
      durationMin: Math.max(3, Math.round(r.duration / 60)),
    }));

    routeCache.set(coordStr, {
      routes: mapped.map((m) => m.coordinates),
      distanceKm: mapped[0].distanceKm,
      durationMin: mapped[0].durationMin,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return { routes: mapped, source: 'osrm' };
  } catch {
    const coords = waypoints.length >= 3 ? waypoints : buildFallbackCoordinates(waypoints[0], waypoints[waypoints.length - 1]);
    const dist = computeLineDistanceKm(coords);
    return {
      routes: [
        {
          coordinates: coords,
          distanceKm: Number((dist * 1.25).toFixed(2)),
          durationMin: Math.max(4, Math.round((dist * 1.25 * 60) / 30)),
        },
      ],
      source: 'synthetic-detour',
    };
  }
}

/**
 * Generates direct + perpendicular detour candidate routes and picks the safest feasible route.
 */
export async function planSafestRoute(
  from: [number, number],
  to: [number, number],
  zones: ZoneGeometryLike[],
  canCrossFlood = false
): Promise<{ best: RouteCandidate; candidates: RouteCandidate[] }> {
  const candidates: RouteCandidate[] = [];

  const directResult = await fetchOsrmRoute([from, to]);
  for (const r of directResult.routes) {
    const evalRes = evaluateRouteRisk(r.coordinates, zones, canCrossFlood);
    candidates.push({
      coordinates: r.coordinates,
      distanceKm: r.distanceKm,
      etaMin: r.durationMin,
      riskScore: evalRes.riskScore,
      intersectedZones: evalRes.intersectedZones,
      isDetour: false,
      source: directResult.source,
    });
  }

  // If direct route hits any disaster zone or risk >= 45, generate lateral detour waypoints
  const directBest = candidates[0];
  if (directBest && (directBest.intersectedZones.length > 0 || directBest.riskScore >= 45)) {
    const activeZones = zones.filter((z) => z.active !== false);
    const hazardCenter =
      activeZones.length > 0 && activeZones[0].polygon?.coordinates?.[0]
        ? getPolygonCentroid(activeZones[0].polygon.coordinates[0])
        : ([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as [number, number]);

    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const norm = Math.hypot(dx, dy) || 0.01;
    const perpX = -dy / norm;
    const perpY = dx / norm;

    const offsetDeg = 0.032; // ~3.5 km lateral detour around Bengaluru zones
    const detourLeft: [number, number] = [
      Number((hazardCenter[0] + perpX * offsetDeg).toFixed(5)),
      Number((hazardCenter[1] + perpY * offsetDeg).toFixed(5)),
    ];
    const detourRight: [number, number] = [
      Number((hazardCenter[0] - perpX * offsetDeg).toFixed(5)),
      Number((hazardCenter[1] - perpY * offsetDeg).toFixed(5)),
    ];

    for (const wp of [detourLeft, detourRight]) {
      const detourRes = await fetchOsrmRoute([from, wp, to]);
      const r = detourRes.routes[0];
      if (r) {
        const evalRes = evaluateRouteRisk(r.coordinates, zones, canCrossFlood);
        candidates.push({
          coordinates: r.coordinates,
          distanceKm: r.distanceKm,
          etaMin: r.durationMin,
          riskScore: evalRes.riskScore,
          intersectedZones: evalRes.intersectedZones,
          isDetour: true,
          source: detourRes.source,
        });
      }
    }
  }

  // Score = riskScore * 1.4 + etaMin * 0.6 so safety is strongly prioritized over minor extra distance
  candidates.sort((a, b) => a.riskScore * 1.4 + a.etaMin * 0.6 - (b.riskScore * 1.4 + b.etaMin * 0.6));

  return {
    best: candidates[0],
    candidates,
  };
}

