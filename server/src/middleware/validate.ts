import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

export const objectIdParamSchema = z
  .object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId'),
  })
  .strict();

export const paginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  })
  .strict();

export function validateRequest(schemas: {
  params?: z.ZodTypeAny;
  query?: z.ZodTypeAny;
  body?: z.ZodTypeAny;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (schemas.params) {
      const p = schemas.params.safeParse(req.params);
      if (!p.success) {
        res.status(400).json({ error: 'Invalid route parameters', details: p.error.flatten().fieldErrors });
        return;
      }
    }
    if (schemas.query) {
      const q = schemas.query.safeParse(req.query);
      if (!q.success) {
        res.status(400).json({ error: 'Invalid query parameters', details: q.error.flatten().fieldErrors });
        return;
      }
    }
    if (schemas.body) {
      const b = schemas.body.safeParse(req.body);
      if (!b.success) {
        res.status(400).json({ error: 'Invalid request body', details: b.error.flatten().fieldErrors });
        return;
      }
      req.body = b.data;
    }
    next();
  };
}

