import { Request, Response } from 'express';
import { DisasterZone } from '../models';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';
import { createZoneSchema, updateZoneSchema } from '../validators/schemas';

export async function listZones(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req);
  const filter: Record<string, unknown> = {};

  if (req.query.type) filter.type = req.query.type;
  if (req.query.source) filter.source = req.query.source;
  if (req.query.active !== undefined) filter.active = req.query.active === 'true';
  if (req.query.minSeverity) filter.severity = { $gte: Number(req.query.minSeverity) };

  const [items, total] = await Promise.all([
    DisasterZone.find(filter)
      .select('name type polygon severity source rainfallMm windKmh active expiresAt description createdAt')
      .sort({ active: -1, severity: -1, createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    DisasterZone.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function getZone(req: Request, res: Response): Promise<void> {
  const zone = await DisasterZone.findById(req.params.id);
  if (!zone) {
    res.status(404).json({ error: 'Disaster zone not found' });
    return;
  }
  res.json({ data: zone });
}

export async function createZone(req: Request, res: Response): Promise<void> {
  const payload = validateBody(createZoneSchema, req, res);
  if (!payload) return;
  const zone = await DisasterZone.create(payload);
  res.status(201).json({ data: zone });
}

export async function updateZone(req: Request, res: Response): Promise<void> {
  const payload = validateBody(updateZoneSchema, req, res);
  if (!payload) return;
  const zone = await DisasterZone.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!zone) {
    res.status(404).json({ error: 'Disaster zone not found' });
    return;
  }
  res.json({ data: zone });
}

