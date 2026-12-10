import { Supplier, ISupplier } from '../models';
import { haversineDistanceKm } from '../utils/geo';
import { AgentContext, AgentResult, IAgent, recordAgentDecision, setAgentRunning } from './types';

export interface RankedSupplier {
  supplierId: string;
  name: string;
  coordinates: [number, number];
  distanceKm: number;
  availableQty: number;
  unit: string;
  category: string;
  reliabilityScore: number;
  matchScore: number;
  stockCoverage: number;
}

export interface SupplierRankInput {
  _id: unknown;
  name: string;
  location: { coordinates: [number, number] };
  inventory: Array<{ item: string; category: string; quantity: number; unit: string }>;
  reliabilityScore: number;
  avgResponseMins: number;
  isActive?: boolean;
}

/** Pure scoring helper (tested in unit tests) */
export function rankSuppliersForNeed(
  suppliers: SupplierRankInput[],
  targetLng: number,
  targetLat: number,
  itemName: string,
  quantityNeeded: number
): RankedSupplier[] {
  const normalizedTarget = itemName.trim().toLowerCase();
  const ranked: RankedSupplier[] = [];

  for (const sup of suppliers) {
    if (sup.isActive === false) continue;
    const invMatch = sup.inventory.find(
      (i) => i.item.toLowerCase().includes(normalizedTarget) || normalizedTarget.includes(i.item.toLowerCase())
    );
    if (!invMatch || invMatch.quantity <= 0) continue;

    const [sLng, sLat] = sup.location.coordinates;
    const distanceKm = Number(haversineDistanceKm(sLng, sLat, targetLng, targetLat).toFixed(2));
    const stockCoverage = Math.min(1, invMatch.quantity / Math.max(1, quantityNeeded));

    // Weighted multi-factor score (0..100): 45% stock coverage, 35% proximity, 20% reliability
    const proximityScore = Math.max(0, 1 - distanceKm / 40);
    const reliabilityNorm = Math.min(1, Math.max(0, sup.reliabilityScore / 100));
    const matchScore = Number(((stockCoverage * 0.45 + proximityScore * 0.35 + reliabilityNorm * 0.2) * 100).toFixed(1));

    ranked.push({
      supplierId: String(sup._id),
      name: sup.name,
      coordinates: [sLng, sLat],
      distanceKm,
      availableQty: invMatch.quantity,
      unit: invMatch.unit,
      category: invMatch.category,
      reliabilityScore: sup.reliabilityScore,
      matchScore,
      stockCoverage: Number((stockCoverage * 100).toFixed(0)),
    });
  }

  ranked.sort((a, b) => b.matchScore - a.matchScore);
  return ranked;
}

export interface SupplyDiscoveryContext extends AgentContext {
  targetCoordinates: [number, number];
  item: string;
  quantityNeeded: number;
  radiusKm?: number;
}

/**
 * Discovers and ranks active regional suppliers using MongoDB 2dsphere geo queries, stock coverage, and reliability.
 */
export class SupplyDiscoveryAgent implements IAgent<SupplyDiscoveryContext, RankedSupplier[]> {
  readonly name = 'SupplyDiscoveryAgent';

  async run(context: SupplyDiscoveryContext): Promise<AgentResult<RankedSupplier[]>> {
    const start = Date.now();
    setAgentRunning(this.name);

    const radiusKm = context.radiusKm ?? 45;
    const [lng, lat] = context.targetCoordinates;

    let candidates: ISupplier[];
    try {
      candidates = await Supplier.find({
        isActive: true,
        location: {
          $nearSphere: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: radiusKm * 1000,
          },
        },
      }).limit(15);
    } catch {
      candidates = await Supplier.find({ isActive: true }).limit(20);
    }

    const ranked = rankSuppliersForNeed(candidates, lng, lat, context.item, context.quantityNeeded);
    context.shared.rankedSuppliers = ranked;

    const top = ranked[0];
    const reasoning = top
      ? `Geo-queried suppliers within ${radiusKm}km for "${context.item}" (need ${context.quantityNeeded}). Ranked ${ranked.length} matches; top pick "${top.name}" has ${top.availableQty} ${top.unit} at ${top.distanceKm}km (reliability ${top.reliabilityScore}%, score ${top.matchScore}).`
      : `Geo-queried suppliers within ${radiusKm}km for "${context.item}", but found 0 active suppliers with stock.`;

    return recordAgentDecision({
      agent: this.name,
      action: top ? 'RANK_SUPPLIERS' : 'NO_STOCK_FOUND',
      success: Boolean(top),
      confidence: top ? 0.93 : 0.4,
      reasoning,
      inputSummary: `Item="${context.item}", qty=${context.quantityNeeded}, radius=${radiusKm}km`,
      outputSummary: top ? `Top supplier: ${top.name} (score ${top.matchScore})` : 'No matching suppliers',
      durationMs: Date.now() - start,
      data: ranked,
    });
  }
}

export const supplyDiscoveryAgent = new SupplyDiscoveryAgent();

