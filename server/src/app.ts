import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env';
import { API_RATE_LIMIT } from './config/constants';
import { getDbMode } from './config/db';
import { AppError } from './utils/AppError';
import { logger } from './utils/logger';
import apiRoutes from './routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(compression());
  app.use(cookieParser());

  const allowedOrigins = env.CLIENT_URL.split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter((o) => Boolean(o) && o !== '*');

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser same-origin / server-to-server requests without Origin header, or exact CLIENT_URL matches
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(AppError.forbidden('CORS policy blocked origin'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(mongoSanitize({ replaceWith: '_' }));
  app.use(hpp());

  const apiLimiter = rateLimit({
    windowMs: API_RATE_LIMIT.WINDOW_MS,
    max: API_RATE_LIMIT.MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again shortly.' },
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    const readyState = mongoose.connection.readyState;
    const dbStatus = readyState === 1 ? 'connected' : readyState === 2 ? 'connecting' : 'disconnected';

    res.status(readyState === 1 ? 200 : 503).json({
      status: readyState === 1 ? 'ok' : 'degraded',
      service: 'reliefgrid-server',
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      database: {
        status: dbStatus,
        mode: getDbMode(),
      },
      llm: {
        provider: 'google-gemini',
        configured: Boolean(env.GEMINI_API_KEY),
        model: env.GEMINI_MODEL,
      },
    });
  });

  app.use('/api', apiRoutes);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use((err: Error & { statusCode?: number; code?: string }, _req: Request, res: Response, next: NextFunction) => {
    void next;
    const statusCode = err instanceof AppError ? err.statusCode : err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    logger.error('HTTP', err.message, env.NODE_ENV !== 'production' ? { stack: err.stack } : undefined);
    res.status(statusCode).json({
      error: env.NODE_ENV === 'production' && statusCode >= 500 ? 'Internal server error' : err.message || 'Internal server error',
    });
  });

  return app;
}
