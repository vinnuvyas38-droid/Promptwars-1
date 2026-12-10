import { AgentLog } from '../models';
import { emitEvent } from '../realtime/socket';

export interface AgentContext {
  correlationId: string;
  trigger: 'scheduled' | 'manual' | 'simulation' | 'event';
  shared: Record<string, unknown>;
}

export interface AgentResult<T = unknown> {
  agent: string;
  action: string;
  success: boolean;
  confidence: number;
  reasoning: string;
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
  data: T;
}

export interface IAgent<C extends AgentContext = AgentContext, R = unknown> {
  readonly name: string;
  run(context: C): Promise<AgentResult<R>>;
}

export interface AgentRuntimeState {
  name: string;
  status: 'idle' | 'running' | 'healthy' | 'warning';
  lastRunAt: string | null;
  lastAction: string;
  lastConfidence: number;
  lastDurationMs: number;
  lastReasoning: string;
}

const agentStates = new Map<string, AgentRuntimeState>();

export function updateAgentState(result: AgentResult<unknown>): void {
  agentStates.set(result.agent, {
    name: result.agent,
    status: result.success ? 'healthy' : 'warning',
    lastRunAt: new Date().toISOString(),
    lastAction: result.action,
    lastConfidence: result.confidence,
    lastDurationMs: result.durationMs,
    lastReasoning: result.reasoning,
  });
}

export function setAgentRunning(agentName: string): void {
  const prev = agentStates.get(agentName);
  agentStates.set(agentName, {
    name: agentName,
    status: 'running',
    lastRunAt: prev?.lastRunAt ?? null,
    lastAction: prev?.lastAction ?? 'INITIALIZING',
    lastConfidence: prev?.lastConfidence ?? 0.9,
    lastDurationMs: prev?.lastDurationMs ?? 0,
    lastReasoning: prev?.lastReasoning ?? 'Executing cycle...',
  });
}

export function getAgentStates(): AgentRuntimeState[] {
  const knownAgents = [
    'WeatherMonitorAgent',
    'FleetTrackerAgent',
    'SupplyDiscoveryAgent',
    'RoutePlannerAgent',
    'OrderCoordinatorAgent',
    'ReplanningAgent',
    'Orchestrator',
  ];

  return knownAgents.map((name) => {
    const existing = agentStates.get(name);
    if (existing) return existing;
    return {
      name,
      status: 'idle',
      lastRunAt: null,
      lastAction: 'STANDBY',
      lastConfidence: 0.9,
      lastDurationMs: 0,
      lastReasoning: 'Awaiting next coordination cycle.',
    };
  });
}

export async function recordAgentDecision<T>(result: AgentResult<T>): Promise<AgentResult<T>> {
  updateAgentState(result);
  try {
    const log = await AgentLog.create({
      agent: result.agent,
      action: result.action,
      reasoning: result.reasoning,
      confidence: result.confidence,
      inputSummary: result.inputSummary,
      outputSummary: result.outputSummary,
      durationMs: result.durationMs,
      timestamp: new Date(),
    });
    emitEvent('agent:log', log);
  } catch (err) {
    console.warn(`[AgentLog] Failed to persist log for ${result.agent}:`, (err as Error).message);
  }
  return result;
}

