import { DisasterZone } from '../models';
import { planSafestRoute, RouteCandidate } from '../services/routingService';
import { AgentContext, AgentResult, IAgent, recordAgentDecision, setAgentRunning } from './types';

export interface RoutePlannerContext extends AgentContext {
  from: [number, number];
  to: [number, number];
  canCrossFlood?: boolean;
  label?: string;
}

export interface RoutePlannerOutput {
  best: RouteCandidate;
  candidates: RouteCandidate[];
}

/**
 * Evaluates OSRM candidate routes against active DisasterZone polygons and generates safe lateral detours.
 */
export class RoutePlannerAgent implements IAgent<RoutePlannerContext, RoutePlannerOutput> {
  readonly name = 'RoutePlannerAgent';

  async run(context: RoutePlannerContext): Promise<AgentResult<RoutePlannerOutput>> {
    const start = Date.now();
    setAgentRunning(this.name);

    const activeZones = await DisasterZone.find({ active: true });
    const plan = await planSafestRoute(context.from, context.to, activeZones, Boolean(context.canCrossFlood));

    context.shared.plannedRoute = plan.best;

    const direct = plan.candidates.find((c) => !c.isDetour) ?? plan.best;
    const reasoning = plan.best.isDetour
      ? `Evaluated ${plan.candidates.length} route candidates via OSRM (${context.label ?? 'corridor'}). Direct route scored risk ${direct.riskScore}/100 crossing ${direct.intersectedZones.length} active disaster zone(s); selected lateral waypoint detour (${plan.best.distanceKm} km, ETA ${plan.best.etaMin} min, risk ${plan.best.riskScore}/100).`
      : `Evaluated ${plan.candidates.length} route candidates via OSRM (${context.label ?? 'corridor'}). Direct route is clear of active disaster zones (${plan.best.distanceKm} km, ETA ${plan.best.etaMin} min, risk ${plan.best.riskScore}/100).`;

    return recordAgentDecision({
      agent: this.name,
      action: plan.best.isDetour ? 'SELECT_DETOUR_ROUTE' : 'SELECT_DIRECT_ROUTE',
      success: true,
      confidence: plan.best.riskScore < 50 ? 0.94 : 0.78,
      reasoning,
      inputSummary: `${context.label ?? 'Route'} against ${activeZones.length} active disaster zones`,
      outputSummary: `${plan.best.distanceKm} km, ${plan.best.etaMin} min, risk=${plan.best.riskScore}`,
      durationMs: Date.now() - start,
      data: plan,
    });
  }
}

export const routePlannerAgent = new RoutePlannerAgent();

