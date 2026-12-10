import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';

export function LoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading ReliefGrid Command Center"
      className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] p-6"
    >
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85] }}
        transition={{ duration: 1.8, repeat: Infinity }}
        className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-600 text-white shadow-2xl shadow-cyan-500/30 mb-5"
      >
        <Activity className="h-8 w-8" />
      </motion.div>
      <div className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
        ReliefGrid Command
      </div>
      <div className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1.5">
        Initializing multi-agent grid &amp; telemetry...
      </div>
    </div>
  );
}
