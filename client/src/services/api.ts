import { io, Socket } from 'socket.io-client';
import type {
  AgentLog,
  AgentStatus,
  Alert,
  AuthUser,
  DisasterZone,
  GlobalSettings,
  HealthInfo,
  Order,
  PredictiveDepletion,
  ReliefCenter,
  ScoredNeed,
  SitrepReport,
  Supplier,
  Vehicle,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (API_BASE || window.location.origin);

let authToken: string | null = typeof window !== 'undefined' ? localStorage.getItem('reliefgrid_token') : null;

export function setAuthToken(token: string | null): void {
  authToken = token;
  if (typeof window !== 'undefined') {
    if (token) localStorage.setItem('reliefgrid_token', token);
    else localStorage.removeItem('reliefgrid_token');
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...init,
    headers,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ data: { token: string; user: AuthUser } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ data: { loggedOut: boolean } }>('/api/auth/logout', { method: 'POST' }),
  getMe: () => request<{ data: AuthUser }>('/api/auth/me'),
  copilotChat: (message: string) =>
    request<{ data: { tool: string; answer: string; toolData: unknown; provider: string } }>('/api/copilot/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  getHealth: () => request<HealthInfo>('/api/health'),
  getSuppliers: () => request<{ data: Supplier[] }>('/api/suppliers?limit=100'),
  getVehicles: () => request<{ data: Vehicle[] }>('/api/vehicles?limit=100'),
  getCenters: () => request<{ data: ReliefCenter[] }>('/api/centers?limit=100'),
  getPriorityNeeds: () => request<{ data: ScoredNeed[] }>('/api/centers/priorities'),
  getZones: () => request<{ data: DisasterZone[] }>('/api/zones?limit=100'),
  getOrders: () => request<{ data: Order[] }>('/api/orders?limit=100'),
  getAgentLogs: () => request<{ data: AgentLog[] }>('/api/agents/logs?limit=100'),
  getAgentStatuses: () => request<{ data: AgentStatus[] }>('/api/agents/status'),
  runAgentCycle: () => request<{ data: unknown }>('/api/agents/run', { method: 'POST' }),
  getAlerts: () => request<{ data: Alert[] }>('/api/alerts?limit=50'),
  getPredictiveAlerts: () => request<{ data: PredictiveDepletion[] }>('/api/alerts/predictive'),
  getSitrepReport: () => request<{ data: SitrepReport }>('/api/reports/sitrep'),
  acknowledgeAlert: (id: string) => request<{ data: Alert }>(`/api/alerts/${id}/acknowledge`, { method: 'POST' }),
  approveOrder: (id: string, approvedBy = 'Command Operator', note?: string) =>
    request<{ data: Order }>(`/api/orders/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approvedBy, note }),
    }),
  rejectOrder: (id: string, reason: string, rejectedBy = 'Command Operator') =>
    request<{ data: Order }>(`/api/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason, rejectedBy }),
    }),
  deliverOrderWithProof: (
    id: string,
    payload: { recipientName: string; notes: string; photoDataUrl?: string; confirmedBy?: string }
  ) =>
    request<{ data: Order }>(`/api/orders/${id}/deliver`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSettings: () => request<{ data: GlobalSettings }>('/api/settings'),
  updateSettings: (payload: Partial<GlobalSettings>) =>
    request<{ data: GlobalSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  simulateDisaster: (payload: {
    name?: string;
    type?: 'flood' | 'storm' | 'landslide' | 'roadblock' | 'fire';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    severity?: number;
  }) =>
    request<{ data: { zone: DisasterZone; alert: Alert } }>('/api/simulate/disaster', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  simulateNeeds: (payload: { centerId?: string; item?: string; quantityNeeded?: number; priority?: 'critical' | 'high' | 'medium' | 'low' }) =>
    request<{ data: { center: ReliefCenter; alert: Alert } }>('/api/simulate/needs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  simulateBlockRoad: () => request<{ data: unknown }>('/api/simulate/block-road', { method: 'POST' }),
  simulateBreakdown: () => request<{ data: unknown }>('/api/simulate/breakdown', { method: 'POST' }),
  simulateScenario: () => request<{ data: unknown }>('/api/simulate/scenario', { method: 'POST' }),
};

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}
