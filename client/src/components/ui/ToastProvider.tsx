import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        role="region"
        aria-label="Live notifications"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const tone = t.tone ?? 'info';
            const borderClass =
              tone === 'error'
                ? 'border-rose-500/40'
                : tone === 'warning'
                ? 'border-amber-500/40'
                : tone === 'success'
                ? 'border-emerald-500/40'
                : 'border-cyan-500/40';
            const Icon =
              tone === 'success' ? CheckCircle2 : tone === 'error' || tone === 'warning' ? AlertTriangle : Info;
            const iconColor =
              tone === 'error'
                ? 'text-rose-400'
                : tone === 'warning'
                ? 'text-amber-400'
                : tone === 'success'
                ? 'text-emerald-400'
                : 'text-cyan-400';

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                className={cn(
                  'pointer-events-auto glass-panel rounded-2xl p-3.5 shadow-2xl flex items-start gap-3 border',
                  borderClass
                )}
              >
                <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', iconColor)} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold">{t.title}</div>
                  {t.description && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {t.description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(t.id)}
                  className="text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

