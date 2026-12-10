import { Request, Response } from 'express';
import { Supplier } from '../models';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';
import { createSupplierSchema, updateSupplierSchema } from '../validators/schemas';

export async function listSuppliers(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req);
  const filter: Record<string, unknown> = {};

  if (req.query.type) filter.type = req.query.type;
  if (req.query.district) filter.district = new RegExp(String(req.query.district), 'i');
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.category) filter['inventory.category'] = req.query.category;
  if (req.query.item) filter['inventory.item'] = new RegExp(String(req.query.item), 'i');

  const [items, total] = await Promise.all([
    Supplier.find(filter)
      .select('name type location address district operatingHours inventory contact reliabilityScore avgResponseMins isActive')
      .sort({ reliabilityScore: -1, name: 1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Supplier.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function findNearbySuppliers(req: Request, res: Response): Promise<void> {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  const radiusKm = Number(req.query.radiusKm ?? 25);

  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    res.status(400).json({ error: 'Valid numeric lng and lat query params are required' });
    return;
  }

  const query: Record<string, unknown> = {
    isActive: true,
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: radiusKm * 1000,
      },
    },
  };

  if (req.query.item) {
    query['inventory.item'] = new RegExp(String(req.query.item), 'i');
  }

  const suppliers = await Supplier.find(query).limit(20);
  res.json({ data: suppliers });
}

export async function getSupplier(req: Request, res: Response): Promise<void> {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) {
    res.status(404).json({ error: 'Supplier not found' });
    return;
  }
  res.json({ data: supplier });
}

export async function createSupplier(req: Request, res: Response): Promise<void> {
  const payload = validateBody(createSupplierSchema, req, res);
  if (!payload) return;
  const supplier = await Supplier.create(payload);
  res.status(201).json({ data: supplier });
}

export async function updateSupplier(req: Request, res: Response): Promise<void> {
  const payload = validateBody(updateSupplierSchema, req, res);
  if (!payload) return;
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!supplier) {
    res.status(404).json({ error: 'Supplier not found' });
    return;
  }
  res.json({ data: supplier });
}

