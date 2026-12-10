import { PriorityLevel } from '../models/ReliefCenter';
import { ZoneGeometryLike } from './routingService';
import { haversineDistanceKm } from '../utils/geo';

export interface ScoredNeed {
  centerId: string;
  centerName: string;
  district: string;
  population: number;
  item: string;
  remainingQty: number;
  priority: PriorityLevel;
  priorityScore: number;
  breakdown: {
    severityPoints: number;
    populationPoints: number;
    urgencyPoints: number;
    routeRiskPoints: number;
  };
}

export function computeNeedPriorityScore(params: {
  priority: PriorityLevel;
  population: number;
  deadline: Date | string;
  centerCoordinates: [number, number];
  activeZones: ZoneGeometryLike[];
  now?: Date;
}): { priorityScore: number; breakdown: ScoredNeed['breakdown'] } {
  const now = params.now ?? new Date();
  const severityMap: Record<PriorityLevel, number> = {
    critical: 40,
    high: 28,
    medium: 16,
    low: 8,
  };
  const severityPoints = severityMap[params.priority] ?? 16;

  // Population impact up to 25 pts
  const populationPoints = Math.min(25, Math.round((params.population / 1500) * 25));

  // Deadline / time-since-request urgency up to 20 pts (shorter remaining window = higher score)
  const deadlineMs = new Date(params.deadline).getTime();
  const hoursRemaining = Math.max(0, (deadlineMs - now.getTime()) / (1000 * 3600));
  const urgencyPoints = hoursRemaining <= 2 ? 20 : hoursRemaining <= 6 ? 15 : hoursRemaining <= 24 ? 9 : 4;

  // Nearby hazard risk up to 15 pts (centers near high-severity disaster zones need prioritized pre-staging)
  let nearestSeverity = 0;
  for (const z of params.activeZones) {
    if (z.active === false) continue;
    const ring = z.polygon?.coordinates?.[0];
    if (!ring || ring.length === 0) continue;
    const centroid = ring[0];
    const distKm = haversineDistanceKm(params.centerCoordinates[0], params.centerCoordinates[1], centroid[0], centroid[1]);
    if (distKm <= 5.5) {
      nearestSeverity = Math.max(nearestSeverity, z.severity);
    }
  }
  const routeRiskPoints = Math.min(15, nearestSeverity * 3);

  const priorityScore = Math.min(100, severityPoints + populationPoints + urgencyPoints + routeRiskPoints);

  return {
    priorityScore,
    breakdown: {
      severityPoints,
      populationPoints,
      urgencyPoints,
      routeRiskPoints,
    },
  };
}
