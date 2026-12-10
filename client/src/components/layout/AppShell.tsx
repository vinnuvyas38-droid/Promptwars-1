import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Contrast,
  FileDown,
  FlaskConical,
  Home,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Navigation,
  Package,
  Play,
  Search,
  Settings,
  Sun,
  Truck,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { LanguageCode, t } from '../../i18n/translations';
import { cn, formatTimeAgo } from '../../lib/utils';
import type { PageId } from '../../types';
import { LoginModal } from '../auth/LoginModal';
import { Badge, Button } from '../ui/primitives';
import { CommandPalette } from '../ui/CommandPalette';

const NAV_ITEMS: Array<{ id: PageId; labelKey: string; icon: typeof MapIcon; badgeKey?: 'orders' }> = [
  { id: 'command', labelKey: 'nav.command', icon: MapIcon },
  { id: 'agents', labelKey: 'nav.agents', icon: Bot },
  { id: 'orders', labelKey: 'nav.orders', icon: ClipboardList, badgeKey: 'orders' },
  { id: 'inventory', labelKey: 'nav.inventory', icon: Package },
  { id: 'centers', labelKey: 'nav.centers', icon: Building2 },
  { id: 'fleet', labelKey: 'nav.fleet', icon: Truck },
  { id: 'analytics', labelKey: 'nav.analytics', icon: BarChart3 },
  { id: 'simulation', labelKey: 'nav.simulation', icon: FlaskConical },
  { id: 'driver', labelKey: 'nav.driver', icon: Navigation },
  { id: 'settings', labelKey: 'nav.settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    page,
    setPage,
    theme,
    toggleTheme,
    highContrast,
    toggleHighContrast,
    language,
    setLanguage,
    user,
    logout,
    socketConnected,
    health,
    alerts,
    orders,
    vehicles,
    acknowledgeAlert,
    runAgentCycle,
    downloadSitrepPdf,
  } = useAppData();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [runningCycle, setRunningCycle] = useState(false);

  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.acknowledged), [alerts]);
  const pendingApprovals = useMemo(() => orders.filter((o) => o.approvalRequired && o.status === 'proposed').length, [orders]);
  const activeVehicles = useMemo(() => vehicles.filter((v) => v.status === 'enroute' || v.status === 'assigned').length, [vehicles]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setNotifOpen(false);
        setLoginOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleRunCycle = async () => {
    setRunningCycle(true);
    try {
      await runAgentCycle();
    } finally {
      setRunningCycle(false);
    }
  };

  if (page === 'landing') {
    return (
      <>
        {children}
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      </>
    );
  }

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div>
        <div className="flex items-center justify-between px-2 py-2.5 mb-4">
          <button
            type="button"
            onClick={() => setPage('landing')}
            className="flex items-center gap-2.5 cursor-pointer group text-left"
          >
            <div aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 text-white shadow-lg shadow-cyan-500/20 shrink-0">
              <Activity className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div>
                <div className="text-sm font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
                  ReliefGrid
                </div>
                <div className="text-[10px] font-mono text-slate-600 dark:text-slate-300">AUTONOMOUS OPS</div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-slate-500 dark:text-slate-300 cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            const badgeCount = item.badgeKey === 'orders' ? pendingApprovals : 0;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setPage(item.id);
                  setMobileOpen(false);
                }}
                className={cn(
                  'w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all cursor-pointer relative',
                  active
                    ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/20 text-cyan-800 dark:text-cyan-200 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50'
                )}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="flex-1 text-left truncate">{t(language, item.labelKey)}</span>}
                {!collapsed && badgeCount > 0 && (
                  <span className="rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-mono font-bold">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200/60 dark:border-slate-800 pt-3">
        {!collapsed && (
          <div className="rounded-xl bg-slate-200/60 dark:bg-slate-900/70 p-3 text-[11px] space-y-1.5 border border-slate-300/60 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Active Fleet</span>
              <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">{activeVehicles} enroute</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">LLM Engine</span>
              <span className="font-mono text-[10px] text-violet-600 dark:text-violet-300">
                {health?.llm?.configured ? 'Gemini Live' : 'Rule Fallback'}
              </span>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setPage('landing')}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50 cursor-pointer"
        >
          <Home aria-hidden="true" className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Overview Landing</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Skip-to-Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-xl focus:bg-cyan-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-xl"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          'hidden lg:block shrink-0 glass-panel border-r transition-all duration-200 sticky top-0 h-screen z-30',
          collapsed ? 'w-[72px]' : 'w-60'
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="relative z-10 w-64 h-full glass-panel border-r"
            >
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-slate-800/60 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              {SidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 glass-panel border-b px-4 lg:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl p-2 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label="Open global command search (Ctrl+K)"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 transition-colors w-40 sm:w-64 cursor-pointer"
            >
              <Search aria-hidden="true" className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
              <span className="flex-1 text-left truncate">Search...</span>
              <kbd className="hidden sm:inline rounded border border-slate-400/60 dark:border-slate-600 px-1.5 py-0.5 text-[10px] font-mono">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Multi-Language Toggle */}
            <div role="group" aria-label="Language selection" className="hidden sm:inline-flex rounded-xl border border-slate-300 dark:border-slate-700 p-0.5 text-[10px] font-mono">
              {(
                [
                  ['en', 'EN', 'English'],
                  ['hi', 'हिं', 'Hindi'],
                  ['kn', 'ಕ', 'Kannada'],
                ] as Array<[LanguageCode, string, string]>
              ).map(([code, label, full]) => (
                <button
                  key={code}
                  type="button"
                  aria-label={`Switch language to ${full}`}
                  aria-pressed={language === code}
                  onClick={() => setLanguage(code)}
                  className={cn(
                    'px-2 py-1 rounded-lg cursor-pointer transition-colors',
                    language === code ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 font-bold' : 'text-slate-600 dark:text-slate-300'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <Badge tone={socketConnected ? 'emerald' : 'amber'} pulse={socketConnected} className="hidden xl:inline-flex">
              {socketConnected ? t(language, 'status.live') : 'RECONNECTING'}
            </Badge>

            <Button size="sm" variant="outline" onClick={downloadSitrepPdf} className="hidden md:inline-flex">
              <FileDown aria-hidden="true" className="h-3.5 w-3.5 text-cyan-500" />
              {t(language, 'btn.sitrep')}
            </Button>

            <Button size="sm" onClick={handleRunCycle} disabled={runningCycle} className="hidden lg:inline-flex">
              <Play aria-hidden="true" className="h-3.5 w-3.5" />
              {runningCycle ? 'Running...' : t(language, 'btn.runCycle')}
            </Button>

            {user ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px]">
                <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300 uppercase">{user.role}</span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setLoginOpen(true)}>
                <LogIn aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </Button>
            )}

            <button
              type="button"
              onClick={toggleHighContrast}
              aria-label={highContrast ? 'Disable high contrast mode' : 'Enable high contrast mode'}
              aria-pressed={highContrast}
              className={cn(
                'rounded-xl p-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer',
                highContrast && 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
              )}
              title="Toggle High-Contrast Mode"
            >
              <Contrast className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="rounded-xl p-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadAlerts.length} unread)`}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-xl p-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadAlerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-mono font-bold text-white">
                    {unreadAlerts.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    role="region"
                    aria-label="Emergency alerts feed"
                    aria-live="polite"
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl glass-panel border shadow-2xl p-3 z-50"
                  >
                    <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-slate-200/60 dark:border-slate-800">
                      <span className="text-xs font-bold">Live Emergency Alerts</span>
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">{unreadAlerts.length} unread</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto space-y-2">
                      {alerts.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-600 dark:text-slate-300">No active alerts.</div>
                      ) : (
                        alerts.slice(0, 8).map((a) => (
                          <div
                            key={a._id}
                            className={cn(
                              'rounded-xl p-2.5 text-xs border transition-opacity',
                              a.acknowledged ? 'opacity-60 border-slate-800/40' : 'border-rose-500/30 bg-rose-500/10'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Badge tone={a.severity === 'critical' ? 'rose' : a.severity === 'high' ? 'amber' : 'cyan'}>
                                    {a.severity.toUpperCase()}
                                  </Badge>
                                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">{formatTimeAgo(a.createdAt)}</span>
                                </div>
                                <p className="text-[11px] leading-relaxed">{a.message}</p>
                              </div>
                              {!a.acknowledged && (
                                <button
                                  type="button"
                                  aria-label={`Acknowledge alert: ${a.message}`}
                                  onClick={() => acknowledgeAlert(a._id)}
                                  className="rounded-lg p-1 hover:bg-emerald-500/20 text-emerald-500 shrink-0 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 min-h-0 outline-none">
          <AnimatePresence mode="wait">
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}
