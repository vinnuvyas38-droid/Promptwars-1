import { memo, useMemo, useState } from 'react';
import { Bot, Clock, Cpu, Play, Sparkles } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { formatTimeAgo } from '../lib/utils';
import { Badge, Button, EmptyState, GlassCard } from '../components/ui/primitives';
import { VirtualList } from '../components/ui/VirtualList';

export const AgentsPage = memo(function AgentsPage() {
  const { agentStatuses, agentLogs, runAgentCycle } = useAppData();
  const [selectedAgent, setSelectedAgent] = useState<string>('ALL');
  const [running, setRunning] = useState(false);

  const filteredLogs = useMemo(() => {
    if (selectedAgent === 'ALL') return agentLogs;
    return agentLogs.filter((l) => l.agent === selectedAgent);
  }, [agentLogs, selectedAgent]);

  const handleRun = async () => {
    setRunning(true);
    try {
      await runAgentCycle();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Agents &amp; Reasoning Stream</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live autonomous multi-agent network continuously evaluating hazards, stock, and safe routes.
          </p>
        </div>
        <Button onClick={handleRun} disabled={running}>
          <Play className="h-4 w-4" />
          {running ? 'Running Orchestrator...' : 'Trigger Agent Cycle'}
        </Button>
      </div>

      {/* Agent Cards Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {agentStatuses.map((ag) => {
          const isSelected = selectedAgent === ag.name;
          return (
            <GlassCard
              key={ag.name}
              hover
              onClick={() => setSelectedAgent(isSelected ? 'ALL' : ag.name)}
              className={`p-4 space-y-3 ${isSelected ? 'border-cyan-500/60 ring-1 ring-cyan-500/30' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{ag.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">{ag.lastAction}</div>
                  </div>
                </div>
                <Badge
                  tone={ag.status === 'running' ? 'cyan' : ag.status === 'healthy' ? 'emerald' : ag.status === 'warning' ? 'amber' : 'neutral'}
                  pulse={ag.status === 'running' || ag.status === 'healthy'}
                >
                  {ag.status.toUpperCase()}
                </Badge>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {ag.lastReasoning}
              </p>

              <div className="flex items-center justify-between pt-1 border-t border-slate-200/50 dark:border-slate-800 text-[11px] font-mono">
                <span className="text-cyan-400">Conf: {Math.round(ag.lastConfidence * 100)}%</span>
                <span className="text-slate-400">{ag.lastDurationMs}ms</span>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Streaming Reasoning Timeline */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-bold">Live Decision &amp; Reasoning Timeline</h2>
            <Badge tone="cyan" pulse>STREAMING</Badge>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['ALL', ...agentStatuses.map((a) => a.name)].map((name) => (
              <button
                key={name}
                onClick={() => setSelectedAgent(name)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer ${
                  selectedAgent === name
                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                    : 'text-slate-400 hover:bg-slate-800/50'
                }`}
              >
                {name === 'ALL' ? 'All Agents' : name.replace('Agent', '')}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <EmptyState
            icon={<Cpu className="h-6 w-6" />}
            title="No reasoning entries yet"
            description="Trigger an agent cycle or run a simulation to watch structured reasoning arrive in real time."
          />
        ) : (
          <div aria-live="polite" aria-label="Streaming AI agent reasoning logs">
            <VirtualList
              items={filteredLogs}
              itemHeight={142}
              height={520}
              renderItem={(log) => (
                <div className="h-full rounded-xl border border-slate-200/60 dark:border-slate-800/90 bg-slate-100/50 dark:bg-slate-900/50 p-3.5 flex flex-col justify-between overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="violet">{log.agent}</Badge>
                      <span className="font-mono text-xs font-semibold text-cyan-400">{log.action}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                      <span>Conf {(log.confidence * 100).toFixed(0)}%</span>
                      <span>{log.durationMs}ms</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimeAgo(log.timestamp)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs leading-snug text-slate-700 dark:text-slate-200 line-clamp-2">{log.reasoning}</p>
                  <div className="grid sm:grid-cols-2 gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <div className="truncate">IN: {log.inputSummary}</div>
                    <div className="truncate">OUT: {log.outputSummary}</div>
                  </div>
                </div>
              )}
            />
          </div>
        )}
      </GlassCard>
    </div>
  );
});

