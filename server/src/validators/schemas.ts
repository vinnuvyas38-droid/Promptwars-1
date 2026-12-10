import { z } from 'zod';

const lngLatSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

const geoPointSchema = z
  .object({
    type: z.literal('Point').default('Point'),
    coordinates: lngLatSchema,
  })
  .strict();

const geoPolygonSchema = z
  .object({
    type: z.literal('Polygon').default('Polygon'),
    coordinates: z.array(z.array(lngLatSchema).min(4)).min(1),
  })
  .strict();

export const createSupplierSchema = z
  .object({
    name: z.string().min(2).max(120),
    type: z.enum(['warehouse', 'pharmacy', 'grocery', 'water', 'fuel']),
    location: geoPointSchema,
    address: z.string().min(3),
    district: z.string().min(2),
    operatingHours: z.string().optional().default('24x7 Emergency Operations'),
    inventory: z
      .array(
        z
          .object({
            item: z.string().min(1),
            category: z.enum(['food', 'water', 'medicine', 'shelter', 'fuel', 'hygiene']),
            quantity: z.number().min(0),
            unit: z.string().min(1),
            expiryDate: z.coerce.date().optional(),
            minThreshold: z.number().min(0).default(20),
          })
          .strict()
      )
      .default([]),
    contact: z
      .object({
        phone: z.string().min(5),
        email: z.string().email(),
      })
      .strict(),
    reliabilityScore: z.number().min(0).max(100).optional().default(90),
    avgResponseMins: z.number().min(1).optional().default(20),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateSupplierSchema = createSupplierSchema.partial().strict();

export const createVehicleSchema = z
  .object({
    vehicleId: z.string().min(2).max(40),
    type: z.enum(['truck', 'van', 'boat', 'bike', 'drone']),
    capacityKg: z.number().min(1),
    fuelLevel: z.number().min(0).max(100).optional().default(100),
    driverName: z.string().min(2),
    driverPhone: z.string().min(5),
    currentLocation: geoPointSchema,
    speedKmh: z.number().min(0).optional().default(0),
    heading: z.number().min(0).max(360).optional().default(0),
    status: z.enum(['idle', 'assigned', 'enroute', 'delivered', 'blocked']).optional().default('idle'),
    assignedOrderId: z.string().nullable().optional().default(null),
    canCrossFlood: z.boolean().optional().default(false),
  })
  .strict();

export const updateVehicleSchema = createVehicleSchema.partial().strict();

export const createCenterSchema = z
  .object({
    name: z.string().min(2).max(120),
    type: z.enum(['shelter', 'hospital', 'community-hall']),
    location: geoPointSchema,
    district: z.string().min(2),
    population: z.number().min(0),
    capacity: z.number().min(1),
    contactPerson: z.string().min(2),
    needs: z
      .array(
        z
          .object({
            item: z.string().min(1),
            quantityNeeded: z.number().min(1),
            quantityReceived: z.number().min(0).optional().default(0),
            priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
            deadline: z.coerce.date(),
          })
          .strict()
      )
      .default([]),
  })
  .strict();

export const updateCenterSchema = createCenterSchema.partial().strict();

export const createZoneSchema = z
  .object({
    name: z.string().min(2).max(120),
    type: z.enum(['flood', 'storm', 'landslide', 'roadblock', 'fire']),
    polygon: geoPolygonSchema,
    severity: z.number().int().min(1).max(5),
    source: z.enum(['weather', 'manual', 'agent']).default('manual'),
    rainfallMm: z.number().min(0).optional().default(0),
    windKmh: z.number().min(0).optional().default(0),
    active: z.boolean().optional().default(true),
    expiresAt: z.coerce.date().optional(),
    description: z.string().min(3),
  })
  .strict();

export const updateZoneSchema = createZoneSchema.partial().strict();

export const createOrderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            item: z.string().min(1),
            category: z.string().optional(),
            quantity: z.number().min(1),
            unit: z.string().min(1),
          })
          .strict()
      )
      .min(1),
    supplierId: z.string().min(1),
    destinationCenterId: z.string().min(1),
    vehicleId: z.string().nullable().optional().default(null),
    priority: z.enum(['critical', 'high', 'medium', 'low']).optional().default('high'),
    status: z
      .enum(['proposed', 'approved', 'dispatched', 'in_transit', 'delivered', 'failed', 'rerouted'])
      .optional()
      .default('proposed'),
    route: z
      .object({
        geometry: z
          .object({
            type: z.literal('LineString').default('LineString'),
            coordinates: z.array(lngLatSchema).default([]),
          })
          .strict()
          .optional(),
        distanceKm: z.number().min(0).default(0),
        etaMin: z.number().min(0).default(0),
        riskScore: z.number().min(0).max(100).default(0),
        avoidedZones: z.array(z.string()).default([]),
      })
      .strict()
      .optional(),
    approvalRequired: z.boolean().optional().default(false),
    createdBy: z.string().optional().default('human-operator'),
  })
  .strict();

export const approveOrderSchema = z
  .object({
    approvedBy: z.string().min(1).optional().default('Command Operator'),
    note: z.string().max(400).optional(),
  })
  .strict();

export const simulateDisasterSchema = z
  .object({
    name: z.string().max(120).optional(),
    type: z.enum(['flood', 'storm', 'landslide', 'roadblock', 'fire']).optional().default('flood'),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    radiusKm: z.number().min(0.3).max(15).optional().default(1.8),
    severity: z.number().int().min(1).max(5).optional().default(4),
    description: z.string().max(400).optional(),
  })
  .strict();

export const simulateNeedsSchema = z
  .object({
    centerId: z.string().optional(),
    item: z.string().min(1).max(120).optional().default('Drinking Water (20L Can)'),
    quantityNeeded: z.number().int().min(1).max(50000).optional().default(120),
    priority: z.enum(['critical', 'high', 'medium', 'low']).optional().default('critical'),
  })
  .strict();
