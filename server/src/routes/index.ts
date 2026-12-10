import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { objectIdParamSchema, paginationQuerySchema, validateRequest } from '../middleware/validate';
import { getMe, login, logout } from '../controllers/authController';
import { copilotChat } from '../controllers/copilotController';
import {
  createSupplier,
  findNearbySuppliers,
  getSupplier,
  listSuppliers,
  updateSupplier,
} from '../controllers/supplierController';
import {
  createVehicle,
  getVehicle,
  listVehicles,
  updateVehicle,
} from '../controllers/vehicleController';
import {
  createCenter,
  getCenter,
  listCenters,
  updateCenter,
} from '../controllers/centerController';
import {
  createZone,
  getZone,
  listZones,
  updateZone,
} from '../controllers/zoneController';
import {
  approveOrder,
  createOrder,
  deliverOrderWithProof,
  getOrder,
  listOrders,
  rejectOrder,
} from '../controllers/orderController';
import {
  acknowledgeAlert,
  getAgentStatuses,
  getPredictiveAlerts,
  getPriorityNeeds,
  getSettings,
  getSitrepReport,
  listAgentLogs,
  listAlerts,
  triggerAgentCycle,
  updateSettings,
} from '../controllers/operationsController';
import {
  simulateBlockRoad,
  simulateBreakdown,
  simulateDisaster,
  simulateFullScenario,
  simulateNeeds,
} from '../controllers/simulationController';

const router = Router();
router.use(optionalAuth);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please wait 15 minutes.' },
});

const nearbyQuerySchema = z
  .object({
    lng: z.coerce.number().min(-180).max(180),
    lat: z.coerce.number().min(-90).max(90),
    radiusKm: z.coerce.number().min(0.5).max(500).optional(),
    item: z.string().max(120).optional(),
  })
  .strict();

const listQuerySchema = paginationQuerySchema
  .extend({
    type: z.string().max(40).optional(),
    district: z.string().max(80).optional(),
    isActive: z.enum(['true', 'false']).optional(),
    category: z.string().max(40).optional(),
    item: z.string().max(120).optional(),
    status: z.string().max(40).optional(),
    priority: z.string().max(40).optional(),
    canCrossFlood: z.enum(['true', 'false']).optional(),
    source: z.string().max(40).optional(),
    active: z.enum(['true', 'false']).optional(),
    minSeverity: z.coerce.number().int().min(1).max(5).optional(),
    approvalRequired: z.enum(['true', 'false']).optional(),
    agent: z.string().max(60).optional(),
    acknowledged: z.enum(['true', 'false']).optional(),
    severity: z.string().max(20).optional(),
  })
  .strict();

const validateId = validateRequest({ params: objectIdParamSchema });
const validateList = validateRequest({ query: listQuerySchema });

// Auth (Stricter rate limit + JWT + httpOnly cookie)
router.post('/auth/login', authLimiter, asyncHandler(login));
router.post('/auth/logout', asyncHandler(logout));
router.get('/auth/me', requireAuth, asyncHandler(getMe));

// AI Copilot
router.post('/copilot/chat', asyncHandler(copilotChat));

// Suppliers
router.get('/suppliers', validateList, asyncHandler(listSuppliers));
router.get('/suppliers/nearby', validateRequest({ query: nearbyQuerySchema }), asyncHandler(findNearbySuppliers));
router.get('/suppliers/:id', validateId, asyncHandler(getSupplier));
router.post('/suppliers', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(createSupplier));
router.patch('/suppliers/:id', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(updateSupplier));

// Vehicles
router.get('/vehicles', validateList, asyncHandler(listVehicles));
router.get('/vehicles/:id', validateId, asyncHandler(getVehicle));
router.post('/vehicles', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(createVehicle));
router.patch('/vehicles/:id', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(updateVehicle));

// Relief Centers & Priority Scoring
router.get('/centers/priorities', asyncHandler(getPriorityNeeds));
router.get('/centers', validateList, asyncHandler(listCenters));
router.get('/centers/:id', validateId, asyncHandler(getCenter));
router.post('/centers', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(createCenter));
router.patch('/centers/:id', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(updateCenter));

// Disaster Zones
router.get('/zones', validateList, asyncHandler(listZones));
router.get('/zones/:id', validateId, asyncHandler(getZone));
router.post('/zones', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(createZone));
router.patch('/zones/:id', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(updateZone));

// Orders (Approve, Reject, Delivery Proof)
router.get('/orders', validateList, asyncHandler(listOrders));
router.get('/orders/:id', validateId, asyncHandler(getOrder));
router.post('/orders', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(createOrder));
router.post('/orders/:id/approve', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(approveOrder));
router.post('/orders/:id/reject', validateId, requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(rejectOrder));
router.post('/orders/:id/deliver', validateId, requireAuth, requireRole('admin', 'dispatcher', 'driver'), asyncHandler(deliverOrderWithProof));

// Agents, Logs, Alerts, Predictive, SITREP & Settings
router.get('/agents/logs', validateList, asyncHandler(listAgentLogs));
router.get('/agents/status', asyncHandler(getAgentStatuses));
router.post('/agents/run', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(triggerAgentCycle));
router.get('/alerts/predictive', asyncHandler(getPredictiveAlerts));
router.get('/alerts', validateList, asyncHandler(listAlerts));
router.post('/alerts/:id/acknowledge', validateId, asyncHandler(acknowledgeAlert));
router.get('/reports/sitrep', asyncHandler(getSitrepReport));
router.get('/settings', asyncHandler(getSettings));
router.put('/settings', requireAuth, requireRole('admin'), asyncHandler(updateSettings));

// Live Demo Simulation Endpoints
router.post('/simulate/disaster', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(simulateDisaster));
router.post('/simulate/needs', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(simulateNeeds));
router.post('/simulate/block-road', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(simulateBlockRoad));
router.post('/simulate/breakdown', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(simulateBreakdown));
router.post('/simulate/scenario', requireAuth, requireRole('admin', 'dispatcher'), asyncHandler(simulateFullScenario));

export default router;
