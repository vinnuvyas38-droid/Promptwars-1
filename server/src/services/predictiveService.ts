import { ReliefCenter } from '../models';

export interface PredictiveDepletion {
  centerId: string;
  centerName: string;
  district: string;
  population: number;
  item: string;
  remainingBufferQty: number;
  hourlyConsumptionRate: number;
  estimatedHoursLeft: number;
  severity: 'critical' | 'high' | 'medium';
  forecastMessage: string;
}

function estimateHourlyRate(item: string, population: number): number {
  const lower = item.toLowerCase();
  if (lower.includes('water')) return Math.max(2, Number(((population * 0.14) / 24).toFixed(2)));
  if (lower.includes('meal') || lower.includes('food') || lower.includes('ration')) {
    return Math.max(3, Number(((population * 0.65) / 24).toFixed(2)));
  }
  if (lower.includes('medicine') || lower.includes('ors') || lower.includes('antibiotic') || lower.includes('first-aid')) {
    return Math.max(1, Number(((population * 0.08) / 24).toFixed(2)));
  }
  if (lower.includes('diesel') || lower.includes('fuel')) {
    return Math.max(1.5, Number(((population * 0.06) / 24).toFixed(2)));
  }
  return Math.max(1, Number(((population * 0.1) / 24).toFixed(2)));
}

export async function computePredictiveDepletions(): Promise<PredictiveDepletion[]> {
  const centers = await ReliefCenter.find();
  const forecasts: PredictiveDepletion[] = [];

  for (const center of centers) {
    for (const need of center.needs) {
      const deficit = need.quantityNeeded - need.quantityReceived;
      if (deficit <= 0) continue;

      const rate = estimateHourlyRate(need.item, center.population);
      // Available buffer inversely scales with unmet deficit ratio
      const receivedBuffer = Math.max(rate * 1.8, need.quantityReceived * 0.45 + 12);
      const estimatedHoursLeft = Number(Math.max(1.2, Math.min(48, receivedBuffer / rate)).toFixed(1));

      if (estimatedHoursLeft <= 18) {
        const severity: PredictiveDepletion['severity'] =
          estimatedHoursLeft <= 4.5 ? 'critical' : estimatedHoursLeft <= 9 ? 'high' : 'medium';

        forecasts.push({
          centerId: String(center._id),
          centerName: center.name,
          district: center.district,
          population: center.population,
          item: need.item,
          remainingBufferQty: Math.round(receivedBuffer),
          hourlyConsumptionRate: rate,
          estimatedHoursLeft,
          severity,
          forecastMessage: `${center.name} will run out of ${need.item} in ~${estimatedHoursLeft} hours (est. ${rate}/hr for ${center.population} people).`,
        });
      }
    }
  }

  forecasts.sort((a, b) => a.estimatedHoursLeft - b.estimatedHoursLeft);
  return forecasts;
}

