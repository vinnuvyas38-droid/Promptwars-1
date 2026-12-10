import { Request, Response } from 'express';
import { Vehicle } from '../models';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';
import { createVehicleSchema, updateVehicleSchema } from '../validators/schemas';

export async function listVehicles(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req);
  const filter: Record<string, unknown> = {};

  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.canCrossFlood !== undefined) filter.canCrossFlood = req.query.canCrossFlood === 'true';

  const [items, total] = await Promise.all([
    Vehicle.find(filter)
      .select('vehicleId type capacityKg fuelLevel driverName currentLocation speedKmh heading status assignedOrderId lastUpdated canCrossFlood')
      .populate('assignedOrderId', 'orderNumber status priority')
      .sort({ vehicleId: 1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Vehicle.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function getVehicle(req: Request, res: Response): Promise<void> {
  const vehicle = await Vehicle.findById(req.params.id).populate('assignedOrderId');
  if (!vehicle) {
    res.status(404).json({ error: 'Vehicle not found' });
    return;
  }
  res.json({ data: vehicle });
}

export async function createVehicle(req: Request, res: Response): Promise<void> {
  const payload = validateBody(createVehicleSchema, req, res);
  if (!payload) return;
  const vehicle = await Vehicle.create(payload);
  res.status(201).json({ data: vehicle });
}

export async function updateVehicle(req: Request, res: Response): Promise<void> {
  const payload = validateBody(updateVehicleSchema, req, res);
  if (!payload) return;
  const vehicle = await Vehicle.findByIdAndUpdate(
    req.params.id,
    { ...payload, lastUpdated: new Date() },
    { new: true, runValidators: true }
  );
  if (!vehicle) {
    res.status(404).json({ error: 'Vehicle not found' });
    return;
  }
  res.json({ data: vehicle });
}

