export type GeoPoint = {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
};

export type GeoPolygon = {
  type: 'Polygon';
  coordinates: number[][][];
};

export interface InventoryItem {
  item: string;
  category: 'food' | 'water' | 'medicine' | 'shelter' | 'fuel' | 'hygiene';
  quantity: number;
  unit: string;
  expiryDate?: string;
  minThreshold: number;
}

export interface Supplier {
  _id: string;
  name: string;
  type: 'warehouse' | 'pharmacy' | 'grocery' | 'water' | 'fuel';
  location: GeoPoint;
  address: string;
  district: string;
  operatingHours: string;
  inventory: InventoryItem[];
  contact: { phone: string; email: string };
  reliabilityScore: number;
  avgResponseMins: number;
  isActive: boolean;
}

export interface Vehicle {
  _id: string;
  vehicleId: string;
  type: 'truck' | 'van' | 'boat' | 'bike' | 'drone';
  capacityKg: number;
  fuelLevel: number;
  driverName: string;
  driverPhone: string;
  currentLocation: GeoPoint;
  speedKmh: number;
  heading: number;
  status: 'idle' | 'assigned' | 'enroute' | 'delivered' | 'blocked';
  assignedOrderId: string | { _id: string; orderNumber: string; status: string; priority: string } | null;
  lastUpdated: string;
  canCrossFlood: boolean;
}

export interface CenterNeed {
  item: string;
  quantityNeeded: number;
  quantityReceived: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  deadline: string;
}

export interface ReliefCenter {
  _id: string;
  name: string;
  type: 'shelter' | 'hospital' | 'community-hall';
  location: GeoPoint;
  district: string;
  population: number;
  capacity: number;
  contactPerson: string;
  needs: CenterNeed[];
}

export interface DisasterZone {
  _id: string;
  name: string;
  type: 'flood' | 'storm' | 'landslide' | 'roadblock' | 'fire';
  polygon: GeoPolygon;
  severity: number;
  source: 'weather' | 'manual' | 'agent';
  rainfallMm: number;
  windKmh: number;
  active: boolean;
  expiresAt: string;
  description: string;
  createdAt: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  items: Array<{ item: string; category?: string; quantity: number; unit: string }>;
  supplierId: string | { _id: string; name: string; type: string; district: string; location: GeoPoint };
  destinationCenterId: string | { _id: string; name: string; type: string; district: string; location: GeoPoint; population?: number };
  vehicleId: string | { _id: string; vehicleId: string; type: string; status: string; currentLocation: GeoPoint; driverName?: string } | null;
  status: 'proposed' | 'approved' | 'dispatched' | 'in_transit' | 'delivered' | 'failed' | 'rerouted' | 'rejected';
  priority: 'critical' | 'high' | 'medium' | 'low';
  route: {
    geometry: { type: 'LineString'; coordinates: number[][] };
    distanceKm: number;
    etaMin: number;
    riskScore: number;
    avoidedZones: string[];
  };
  approvalRequired: boolean;
  approvedBy: string | null;
  rejectedBy?: string | null;
  rejectionReason?: string | null;
  decisionExplanation?: {
    summary: string;
    priorityScore: number;
    provider: string;
    alternativesConsidered: Array<{
      supplierName: string;
      vehicleId?: string;
      routeDistanceKm: number;
      riskScore: number;
      matchScore: number;
      rejectedReason: string;
    }>;
  };
  deliveryProof?: {
    photoDataUrl?: string;
    recipientName?: string;
    notes?: string;
    confirmedAt?: string;
    confirmedBy?: string;
  };
  timeline: Array<{ status: string; time: string; note: string }>;
  createdBy: string;
  createdAt: string;
}

export interface AgentLog {
  _id: string;
  agent: string;
  action: string;
  reasoning: string;
  confidence: number;
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
  timestamp: string;
}

export interface Alert {
  _id: string;
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  relatedId: string | null;
  acknowledged: boolean;
  createdAt: string;
}

export interface AgentStatus {
  name: string;
  status: 'idle' | 'running' | 'healthy' | 'warning';
  lastRunAt: string | null;
  lastAction: string;
  lastConfidence: number;
  lastDurationMs: number;
  lastReasoning: string;
}

export interface GlobalSettings {
  rainfallThresholdMm: number;
  windThresholdKmh: number;
  autoApproveMaxRiskScore: number;
  requireHumanApprovalForCritical: boolean;
  orchestratorEnabled: boolean;
  notificationsEnabled: boolean;
  soundAlertsEnabled: boolean;
  weatherPollIntervalSec: number;
}

export interface HealthInfo {
  status: string;
  database: { status: string; mode: string };
  llm: { provider: string; configured: boolean; model: string };
}

export type UserRole = 'admin' | 'dispatcher' | 'driver';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  vehicleCode?: string;
}

export interface ScoredNeed {
  centerId: string;
  centerName: string;
  district: string;
  population: number;
  item: string;
  remainingQty: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  priorityScore: number;
  breakdown: {
    severityPoints: number;
    populationPoints: number;
    urgencyPoints: number;
    routeRiskPoints: number;
  };
}

export interface PredictiveDepletion {
  centerId: string;
  centerName: string;
  district: string;
  population: number;
  item: string;
  remainingBufferQty: number;
  hourlyConsumptionRate: number;
  estimatedHoursLeft: number;
  severity: 'critical' | 'high' | 'medium';
  forecastMessage: string;
}

export interface SitrepReport {
  generatedAt: string;
  region: string;
  summary: {
    activeSuppliers: number;
    totalVehicles: number;
    enrouteVehicles: number;
    blockedVehicles: number;
    reliefCenters: number;
    totalPeopleServed: number;
    activeDisasterZones: number;
    activeOrders: number;
    deliveredOrders: number;
  };
  zones: Array<{ name: string; type: string; severity: number; description: string }>;
  predictiveAlerts: PredictiveDepletion[];
  recentOrders: Array<{ orderNumber: string; status: string; priority: string; riskScore: number; etaMin: number }>;
  recentAgentDecisions: Array<{ agent: string; action: string; reasoning: string }>;
}

export type PageId =
  | 'landing'
  | 'command'
  | 'agents'
  | 'orders'
  | 'inventory'
  | 'centers'
  | 'fleet'
  | 'analytics'
  | 'simulation'
  | 'driver'
  | 'settings';

