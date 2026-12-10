import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, Sparkles, Terminal, X } from 'lucide-react';
import { api } from '../../services/api';
import { useAppData } from '../../context/AppDataContext';
import { sanitizeText } from '../../lib/utils';
import { Badge, Button } from '../ui/primitives';

interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  tool?: string;
  provider?: string;
}

const QUICK_PROMPTS = [
  'Which centers are running out of water?',
  'Reroute all trucks avoiding Zone 2',
  'Which centers will run out soon?',
  'Show blocked vehicles',
];

export function CopilotChatWidget() {
  const { refreshAll, page } = useAppData();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'copilot',
      text: 'ReliefGrid AI Copilot online. Ask about center shortages, predictive depletion, fleet telemetry, or command live reroutes.',
      tool: 'ready',
    },
  ]);

  if (page === 'landing') return null;

  const sendMessage = async (textToSend?: string) => {
    const query = sanitizeText(textToSend ?? input);
    if (!query || loading) return;

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: query }]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.copilotChat(query);
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          sender: 'copilot',
          text: res.data.answer,
          tool: res.data.tool,
          provider: res.data.provider,
        },
      ]);
      if (res.data.tool === 'reroute_avoiding_zone' || res.data.tool === 'trigger_emergency_dispatch') {
        await refreshAll();
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'copilot',
          text: `Error executing tool: ${(err as Error).message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      <motion.button
        type="button"
        aria-label="Open ReliefGrid AI Copilot chat"
        aria-expanded={open}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-600 to-violet-600 px-4 py-3 text-xs font-bold text-white shadow-2xl shadow-cyan-500/30 cursor-pointer"
      >
        <Sparkles aria-hidden="true" className="h-4 w-4" />
        <span className="hidden sm:inline">AI Copilot</span>
      </motion.button>

      {/* Floating Chat Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="false"
            aria-label="ReliefGrid AI Copilot"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-20 right-5 z-50 w-[360px] sm:w-[400px] max-w-[calc(100vw-2rem)] rounded-2xl glass-panel border border-cyan-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[540px]"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/50 dark:border-slate-800 bg-gradient-to-r from-cyan-500/10 to-violet-500/10">
              <div className="flex items-center gap-2">
                <Bot aria-hidden="true" className="h-4 w-4 text-cyan-400" />
                <span className="text-xs font-bold">ReliefGrid AI Copilot</span>
                <Badge tone="cyan" pulse>LIVE DB</Badge>
              </div>
              <button
                type="button"
                aria-label="Close AI Copilot"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 hover:bg-slate-800/60 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div aria-live="polite" className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 max-w-[88%] whitespace-pre-line leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-gradient-to-r from-cyan-500 to-violet-600 text-white'
                        : 'bg-slate-200/70 dark:bg-slate-900/80 border border-slate-300/50 dark:border-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.tool && m.tool !== 'ready' && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] font-mono text-cyan-400">
                      <Terminal className="h-2.5 w-2.5" />
                      tool: {m.tool}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="text-[11px] font-mono text-cyan-400 animate-pulse">Querying live MongoDB tools...</div>
              )}
            </div>

            {/* Quick Suggestion Chips */}
            <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="shrink-0 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] text-cyan-400 hover:bg-cyan-500/20 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2 border-t border-slate-200/50 dark:border-slate-800 p-2.5"
            >
              <input
                aria-label="Ask ReliefGrid Copilot"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Copilot or issue reroute..."
                className="flex-1 bg-transparent px-2 text-xs outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400"
              />
              <Button size="sm" type="submit" aria-label="Send message" disabled={loading || !input.trim()}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

