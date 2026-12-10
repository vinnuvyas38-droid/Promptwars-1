import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, ShieldCheck, Truck, UserCog, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../ui/ToastProvider';
import { Button } from '../ui/primitives';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@reliefgrid.org', pass: 'admin123', icon: ShieldCheck, desc: 'Full settings, approvals & overrides' },
  { role: 'Dispatcher', email: 'dispatch@reliefgrid.org', pass: 'dispatch123', icon: UserCog, desc: 'Orders, simulations & AI cycle control' },
  { role: 'Field Driver', email: 'driver@reliefgrid.org', pass: 'driver123', icon: Truck, desc: 'Mobile route & proof-of-delivery view' },
];

export function LoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { loginWithCredentials } = useAppData();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('admin@reliefgrid.org');
  const [password, setPassword] = useState('admin123');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const titleId = useId();
  const emailId = useId();
  const passId = useId();
  const errId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleLogin = async (eMail: string, pass: string) => {
    setErrorMsg('');
    if (!eMail.includes('@') || pass.length < 4) {
      setErrorMsg('Please enter a valid email address and password (min 4 characters).');
      return;
    }
    setLoading(true);
    try {
      await loginWithCredentials(eMail, pass);
      onClose();
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      pushToast({ title: 'Login Failed', description: msg, tone: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative z-10 w-full max-w-md rounded-2xl glass-panel border border-cyan-500/30 p-6 shadow-2xl space-y-5 outline-none"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound aria-hidden="true" className="h-5 w-5 text-cyan-400" />
                <h2 id={titleId} className="text-base font-bold">Role-Based Command Sign-In</h2>
              </div>
              <button
                type="button"
                aria-label="Close sign-in dialog"
                onClick={onClose}
                className="rounded-lg p-1 hover:bg-slate-800/60 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase text-slate-600 dark:text-slate-300">
                Quick Demo Roles (JWT Auth)
              </div>
              <div className="grid gap-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleLogin(acc.email, acc.pass)}
                      className="flex items-center gap-3 rounded-xl border border-slate-300/60 dark:border-slate-700/80 bg-slate-100/60 dark:bg-slate-900/40 p-3 text-left hover:border-cyan-500/50 transition-colors cursor-pointer"
                    >
                      <div aria-hidden="true" className="h-9 w-9 rounded-lg bg-cyan-500/15 text-cyan-500 dark:text-cyan-400 flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold">{acc.role}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{acc.desc}</div>
                      </div>
                      <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-400">Sign In →</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(email, password);
              }}
              className="space-y-3 border-t border-slate-200/60 dark:border-slate-800 pt-4 text-xs"
            >
              <div>
                <label htmlFor={emailId} className="block font-medium mb-1">
                  Operator Email
                </label>
                <input
                  id={emailId}
                  type="email"
                  value={email}
                  aria-describedby={errorMsg ? errId : undefined}
                  aria-invalid={Boolean(errorMsg)}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label htmlFor={passId} className="block font-medium mb-1">
                  Password
                </label>
                <input
                  id={passId}
                  type="password"
                  value={password}
                  aria-describedby={errorMsg ? errId : undefined}
                  aria-invalid={Boolean(errorMsg)}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 outline-none focus:border-cyan-500"
                />
              </div>
              {errorMsg && (
                <p id={errId} role="alert" className="text-[11px] font-medium text-rose-500 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Authenticating...' : 'Sign In with JWT'}
              </Button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
