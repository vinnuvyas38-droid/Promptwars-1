import { Request, Response } from 'express';
import { ReliefCenter } from '../models';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';
import { createCenterSchema, updateCenterSchema } from '../validators/schemas';

export async function listCenters(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req);
  const filter: Record<string, unknown> = {};

  if (req.query.type) filter.type = req.query.type;
  if (req.query.district) filter.district = new RegExp(String(req.query.district), 'i');
  if (req.query.priority) filter['needs.priority'] = req.query.priority;

  const [items, total] = await Promise.all([
    ReliefCenter.find(filter)
      .select('name type location district population capacity contactPerson needs')
      .sort({ population: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    ReliefCenter.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function getCenter(req: Request, res: Response): Promise<void> {
  const center = await ReliefCenter.findById(req.params.id);
  if (!center) {
    res.status(404).json({ error: 'Relief center not found' });
    return;
  }
  res.json({ data: center });
}

export async function createCenter(req: Request, res: Response): Promise<void> {
  const payload = validateBody(createCenterSchema, req, res);
  if (!payload) return;
  const center = await ReliefCenter.create(payload);
  res.status(201).json({ data: center });
}

export async function updateCenter(req: Request, res: Response): Promise<void> {
  const payload = validateBody(updateCenterSchema, req, res);
  if (!payload) return;
  const center = await ReliefCenter.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!center) {
    res.status(404).json({ error: 'Relief center not found' });
    return;
  }
  res.json({ data: center });
}

