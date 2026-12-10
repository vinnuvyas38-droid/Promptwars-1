import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { User } from '../models';
import { AuthenticatedRequest } from '../middleware/auth';
import { signJwt, verifyPassword } from '../utils/jwt';
import { validateBody } from '../utils/validate';

const loginSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(4).max(128),
  })
  .strict();

export async function login(req: Request, res: Response): Promise<void> {
  const payload = validateBody(loginSchema, req, res);
  if (!payload) return;

  const user = await User.findOne({ email: payload.email.toLowerCase() });
  if (!user || !(await verifyPassword(payload.password, user.passwordHash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = signJwt({
    sub: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
    vehicleCode: user.vehicleCode,
  });

  res.cookie('reliefgrid_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 15 * 60 * 1000,
  });

  res.json({
    data: {
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        vehicleCode: user.vehicleCode,
      },
    },
  });
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie('reliefgrid_token');
  res.json({ data: { loggedOut: true } });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  res.json({ data: req.user });
}
