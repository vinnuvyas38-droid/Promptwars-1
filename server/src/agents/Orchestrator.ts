import { env } from '../config/env';
import { AGENT_LIMITS } from '../config/constants';
import { getGlobalSettings } from '../models/Setting';
import { logger } from '../utils/logger';
import { fleetTrackerAgent } from './FleetTrackerAgent';
import { orderCoordinatorAgent } from './OrderCoordinatorAgent';
import { replanningAgent } from './ReplanningAgent';
import { AgentContext, recordAgentDecision, setAgentRunning } from './types';
import { weatherMonitorAgent } from './WeatherMonitorAgent';

/**
 * Coordinates the multi-agent detect -> plan -> act -> monitor cycle and background telemetry loops.
 */
class Orchestrator {
  private isCycleRunning = false;
  private lastCycleAt = 0;
  private orchestratorTimer: NodeJS.Timeout | null = null;
  private simulatorTimer: NodeJS.Timeout | null = null;
  private weatherTimer: NodeJS.Timeout | null = null;

  async runCycle(trigger: AgentContext['trigger'] = 'scheduled'): Promise<{
    correlationId: string;
    weather?: unknown;
    replanning: unknown;
    coordination: unknown;
  }> {
    const now = Date.now();
    // Debounce rapid scheduled/event bursts
    if (this.isCycleRunning || (trigger === 'scheduled' && now - this.lastCycleAt < AGENT_LIMITS.ORCHESTRATOR_DEBOUNCE_MS)) {
      return {
        correlationId: 'skipped-debounced',
        replanning: { skipped: true },
        coordination: { skipped: true },
      };
    }

    this.isCycleRunning = true;
    this.lastCycleAt = now;
    const start = Date.now();
    const correlationId = `cyc-${Date.now()}`;
    setAgentRunning('Orchestrator');

    try {
      const context: AgentContext = {
        correlationId,
        trigger,
        shared: {},
      };

      // Detect -> Replan -> Coordinate -> Monitor
      const weatherRes = trigger === 'manual' || trigger === 'simulation'
        ? await weatherMonitorAgent.run(context)
        : undefined;
      const replanRes = await replanningAgent.run(context);
      const coordRes = await orderCoordinatorAgent.run(context);

      await recordAgentDecision({
        agent: 'Orchestrator',
        action: 'COMPLETE_COORDINATION_CYCLE',
        success: true,
        confidence: 0.95,
        reasoning: `Executed detect->plan->act->monitor cycle (${trigger}). Replanning: ${replanRes.outputSummary}. Coordination: ${coordRes.outputSummary}.`,
        inputSummary: `Trigger=${trigger}, correlationId=${correlationId}`,
        outputSummary: `Cycle completed in ${Date.now() - start}ms`,
        durationMs: Date.now() - start,
        data: {
          replanning: replanRes.data,
          coordination: coordRes.data,
        },
      });

      return {
        correlationId,
        weather: weatherRes?.data,
        replanning: replanRes.data,
        coordination: coordRes.data,
      };
    } finally {
      this.isCycleRunning = false;
    }
  }

  startLoops(): void {
    if (this.simulatorTimer) return;

    // 1. Live Vehicle Simulator loop (every 2.5s)
    this.simulatorTimer = setInterval(async () => {
      try {
        await fleetTrackerAgent.tickSimulator();
      } catch (err) {
        console.warn('[FleetSimulator] Tick error:', (err as Error).message);
      }
    }, env.SIMULATOR_TICK_MS);

    // 2. Orchestrator coordination loop (every 15s)
    this.orchestratorTimer = setInterval(async () => {
      try {
        const settings = await getGlobalSettings();
        if (!settings.orchestratorEnabled) return;
        await this.runCycle('scheduled');
      } catch (err) {
        console.warn('[Orchestrator] Cycle error:', (err as Error).message);
      }
    }, env.ORCHESTRATOR_INTERVAL_MS);

    // 3. Weather Monitor loop (every 3 min)
    this.weatherTimer = setInterval(async () => {
      try {
        await weatherMonitorAgent.run({
          correlationId: `wx-${Date.now()}`,
          trigger: 'scheduled',
          shared: {},
        });
      } catch (err) {
        console.warn('[WeatherMonitor] Poll error:', (err as Error).message);
      }
    }, env.WEATHER_POLL_INTERVAL_MS);

    logger.info('Orchestrator', 'Multi-agent & fleet simulator loops started');
  }

  stopLoops(): void {
    if (this.simulatorTimer) clearInterval(this.simulatorTimer);
    if (this.orchestratorTimer) clearInterval(this.orchestratorTimer);
    if (this.weatherTimer) clearInterval(this.weatherTimer);
    this.simulatorTimer = null;
    this.orchestratorTimer = null;
    this.weatherTimer = null;
  }
}

export const orchestrator = new Orchestrator();

