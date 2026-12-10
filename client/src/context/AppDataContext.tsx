import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getSocket, setAuthToken } from '../services/api';
import { useToast } from '../components/ui/ToastProvider';
import { generateSitrepPdf } from '../lib/sitrepPdf';
import type { LanguageCode } from '../i18n/translations';
import type {
  AgentLog,
  AgentStatus,
  Alert,
  AuthUser,
  DisasterZone,
  GlobalSettings,
  HealthInfo,
  Order,
  PageId,
  PredictiveDepletion,
  ReliefCenter,
  ScoredNeed,
  Supplier,
  Vehicle,
} from '../types';

interface AppDataContextValue {
  page: PageId;
  setPage: (p: PageId) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  highContrast: boolean;
  toggleHighContrast: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  user: AuthUser | null;
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
  socketConnected: boolean;
  health: HealthInfo | null;
  suppliers: Supplier[];
  vehicles: Vehicle[];
  vehicleTrails: Record<string, [number, number][]>;
  centers: ReliefCenter[];
  priorityNeeds: ScoredNeed[];
  predictiveAlerts: PredictiveDepletion[];
  zones: DisasterZone[];
  orders: Order[];
  agentLogs: AgentLog[];
  agentStatuses: AgentStatus[];
  alerts: Alert[];
  settings: GlobalSettings | null;
  focusedVehicleId: string | null;
  focusVehicleOnMap: (vehicleId: string) => void;
  clearFocusedVehicle: () => void;
  refreshAll: () => Promise<void>;
  approveOrder: (orderId: string, note?: string) => Promise<void>;
  rejectOrder: (orderId: string, reason: string) => Promise<void>;
  deliverOrder: (orderId: string, payload: { recipientName: string; notes: string; photoDataUrl?: string }) => Promise<void>;
  acknowledgeAlert: (alertId: string) => Promise<void>;
  runAgentCycle: () => Promise<void>;
  saveSettings: (patch: Partial<GlobalSettings>) => Promise<void>;
  downloadSitrepPdf: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { pushToast } = useToast();
  const [page, setPage] = useState<PageId>('landing');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [highContrast, setHighContrast] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('reliefgrid_user');
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(() => getSocket().connected);

  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleTrails, setVehicleTrails] = useState<Record<string, [number, number][]>>({});
  const [centers, setCenters] = useState<ReliefCenter[]>([]);
  const [priorityNeeds, setPriorityNeeds] = useState<ScoredNeed[]>([]);
  const [predictiveAlerts, setPredictiveAlerts] = useState<PredictiveDepletion[]>([]);
  const [zones, setZones] = useState<DisasterZone[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [agentStatuses, setAgentStatuses] = useState<AgentStatus[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [settings, setSettings] = useState<GlobalSettings | null>(null);
  const [focusedVehicleId, setFocusedVehicleId] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    root.classList.toggle('high-contrast', highContrast);
  }, [theme, highContrast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleHighContrast = useCallback(() => {
    setHighContrast((prev) => !prev);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, sup, veh, cen, prio, pred, zon, ord, logs, statuses, alts, sett] = await Promise.all([
        api.getHealth().catch(() => null),
        api.getSuppliers(),
        api.getVehicles(),
        api.getCenters(),
        api.getPriorityNeeds().catch(() => ({ data: [] })),
        api.getPredictiveAlerts().catch(() => ({ data: [] })),
        api.getZones(),
        api.getOrders(),
        api.getAgentLogs(),
        api.getAgentStatuses(),
        api.getAlerts(),
        api.getSettings().catch(() => ({ data: null })),
      ]);

      if (h) setHealth(h);
      setSuppliers(sup.data);
      setVehicles(veh.data);
      setCenters(cen.data);
      setPriorityNeeds(prio.data);
      setPredictiveAlerts(pred.data);
      setZones(zon.data);
      setOrders(ord.data);
      setAgentLogs(logs.data);
      setAgentStatuses(statuses.data);
      setAlerts(alts.data);
      if (sett.data) setSettings(sett.data);
    } catch (err) {
      pushToast({
        title: 'API Connection Notice',
        description: (err as Error).message,
        tone: 'warning',
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void refreshAll();
    });
    return () => {
      active = false;
    };
  }, [refreshAll]);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onVehiclePosition = (update: Partial<Vehicle> & { _id: string }) => {
      setVehicles((prev) => prev.map((v) => (v._id === update._id ? { ...v, ...update } : v)));
      if (update.currentLocation?.coordinates) {
        const [lng, lat] = update.currentLocation.coordinates;
        setVehicleTrails((prev) => {
          const existing = prev[update._id] ?? [];
          const next = [...existing, [lat, lng] as [number, number]].slice(-14);
          return { ...prev, [update._id]: next };
        });
      }
    };

    const onVehicleBatch = (updates: Array<Partial<Vehicle> & { _id: string }>) => {
      if (!Array.isArray(updates) || updates.length === 0) return;
      const updateMap = new Map(updates.map((u) => [u._id, u]));
      setVehicles((prev) => prev.map((v) => (updateMap.has(v._id) ? { ...v, ...updateMap.get(v._id)! } : v)));
      setVehicleTrails((prev) => {
        const nextTrails = { ...prev };
        for (const u of updates) {
          if (u.currentLocation?.coordinates) {
            const [lng, lat] = u.currentLocation.coordinates;
            const existing = nextTrails[u._id] ?? [];
            nextTrails[u._id] = [...existing, [lat, lng] as [number, number]].slice(-14);
          }
        }
        return nextTrails;
      });
    };

    const onZoneUpdated = (zone: DisasterZone) => {
      setZones((prev) => {
        const idx = prev.findIndex((z) => z._id === zone._id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = zone;
          return copy;
        }
        return [zone, ...prev];
      });
    };

    const onOrderUpdated = (order: Order) => {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o._id === order._id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = order;
          return copy;
        }
        return [order, ...prev];
      });
    };

    const onAgentLog = (log: AgentLog) => {
      setAgentLogs((prev) => [log, ...prev].slice(0, 120));
      api.getAgentStatuses().then((r) => setAgentStatuses(r.data)).catch((err: unknown) => {
        console.warn('[AgentStatus] Refresh failed:', (err as Error).message);
      });
    };

    const onAlertNew = (alert: Alert) => {
      setAlerts((prev) => [alert, ...prev.filter((a) => a._id !== alert._id)].slice(0, 50));
      pushToast({
        title: alert.type.replace(/_/g, ' ').toUpperCase(),
        description: alert.message,
        tone: alert.severity === 'critical' ? 'error' : alert.severity === 'high' ? 'warning' : 'info',
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('vehicle:position', onVehiclePosition);
    socket.on('vehicle:batch', onVehicleBatch);
    socket.on('zone:updated', onZoneUpdated);
    socket.on('order:updated', onOrderUpdated);
    socket.on('agent:log', onAgentLog);
    socket.on('alert:new', onAlertNew);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('vehicle:position', onVehiclePosition);
      socket.off('vehicle:batch', onVehicleBatch);
      socket.off('zone:updated', onZoneUpdated);
      socket.off('order:updated', onOrderUpdated);
      socket.off('agent:log', onAgentLog);
      socket.off('alert:new', onAlertNew);
    };
  }, [pushToast]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      setAuthToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('reliefgrid_user', JSON.stringify(res.data.user));
      pushToast({
        title: `Signed in as ${res.data.user.name}`,
        description: `Role: ${res.data.user.role.toUpperCase()}`,
        tone: 'success',
      });
      if (res.data.user.role === 'driver') {
        setPage('driver');
      }
    },
    [pushToast]
  );

  const logout = useCallback(() => {
    void api.logout().catch((err: unknown) => {
      console.warn('[Auth] Logout request failed:', (err as Error).message);
    });
    setAuthToken(null);
    setUser(null);
    localStorage.removeItem('reliefgrid_user');
    pushToast({ title: 'Signed Out', description: 'Returned to guest command view.', tone: 'info' });
  }, [pushToast]);

  const approveOrder = useCallback(
    async (orderId: string, note?: string) => {
      const actor = user ? `${user.name} (${user.role})` : 'Command Operator';
      const res = await api.approveOrder(orderId, actor, note);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
      pushToast({
        title: `Order ${res.data.orderNumber} Approved`,
        description: 'Cleared for immediate autonomous fleet dispatch.',
        tone: 'success',
      });
      refreshAll();
    },
    [pushToast, refreshAll, user]
  );

  const rejectOrder = useCallback(
    async (orderId: string, reason: string) => {
      const actor = user ? `${user.name} (${user.role})` : 'Command Operator';
      const res = await api.rejectOrder(orderId, reason, actor);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
      pushToast({
        title: `Order ${res.data.orderNumber} Rejected`,
        description: reason,
        tone: 'warning',
      });
      refreshAll();
    },
    [pushToast, refreshAll, user]
  );

  const deliverOrder = useCallback(
    async (orderId: string, payload: { recipientName: string; notes: string; photoDataUrl?: string }) => {
      const res = await api.deliverOrderWithProof(orderId, {
        ...payload,
        confirmedBy: user?.name ?? 'Field Driver',
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
      pushToast({
        title: `Delivery Confirmed (${res.data.orderNumber})`,
        description: `Signed by ${payload.recipientName}`,
        tone: 'success',
      });
      refreshAll();
    },
    [pushToast, refreshAll, user]
  );

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    await api.acknowledgeAlert(alertId);
    setAlerts((prev) => prev.map((a) => (a._id === alertId ? { ...a, acknowledged: true } : a)));
  }, []);

  const runAgentCycle = useCallback(async () => {
    pushToast({
      title: 'Orchestrator Cycle Triggered',
      description: 'Running WeatherMonitor -> Replanning -> OrderCoordinator...',
      tone: 'info',
    });
    await api.runAgentCycle();
    await refreshAll();
    pushToast({
      title: 'Agent Cycle Complete',
      description: 'Reasoning logs and dispatch plans updated.',
      tone: 'success',
    });
  }, [pushToast, refreshAll]);

  const saveSettings = useCallback(
    async (patch: Partial<GlobalSettings>) => {
      const res = await api.updateSettings(patch);
      setSettings(res.data);
      pushToast({
        title: 'Settings Saved',
        description: 'Agent thresholds and approval policies updated.',
        tone: 'success',
      });
    },
    [pushToast]
  );

  const downloadSitrepPdf = useCallback(async () => {
    const res = await api.getSitrepReport();
    generateSitrepPdf(res.data);
    pushToast({
      title: 'SITREP PDF Downloaded',
      description: 'Executive disaster situation report exported.',
      tone: 'success',
    });
  }, [pushToast]);

  const focusVehicleOnMap = useCallback((vehicleId: string) => {
    setFocusedVehicleId(vehicleId);
    setPage('command');
  }, []);

  const clearFocusedVehicle = useCallback(() => setFocusedVehicleId(null), []);

  return (
    <AppDataContext.Provider
      value={{
        page,
        setPage,
        theme,
        toggleTheme,
        highContrast,
        toggleHighContrast,
        language,
        setLanguage,
        user,
        loginWithCredentials,
        logout,
        loading,
        socketConnected,
        health,
        suppliers,
        vehicles,
        vehicleTrails,
        centers,
        priorityNeeds,
        predictiveAlerts,
        zones,
        orders,
        agentLogs,
        agentStatuses,
        alerts,
        settings,
        focusedVehicleId,
        focusVehicleOnMap,
        clearFocusedVehicle,
        refreshAll,
        approveOrder,
        rejectOrder,
        deliverOrder,
        acknowledgeAlert,
        runAgentCycle,
        saveSettings,
        downloadSitrepPdf,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}
