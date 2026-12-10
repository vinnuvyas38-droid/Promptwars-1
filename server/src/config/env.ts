import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(5000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    MONGODB_URI: z.string().optional().default(''),
    USE_IN_MEMORY_DB: z
      .string()
      .optional()
      .transform((v) => v === 'true'),
    JWT_SECRET: z.string().optional().default(''),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
    CLIENT_URL: z.string().min(1).default('http://localhost:5173'),
    OSRM_BASE_URL: z.string().url().default('https://router.project-osrm.org'),
    OPEN_METEO_BASE_URL: z.string().url().default('https://api.open-meteo.com/v1/forecast'),
    WEATHER_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(180000),
    ORCHESTRATOR_INTERVAL_MS: z.coerce.number().int().positive().default(15000),
    SIMULATOR_TICK_MS: z.coerce.number().int().positive().default(2500),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.JWT_SECRET || data.JWT_SECRET.length < 24) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET (>= 24 chars) is required in production',
        });
      }
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required in production',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

// In development/test, generate a random per-process ephemeral secret if JWT_SECRET is omitted (never hardcode a secret)
const resolvedJwtSecret = parsed.data.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export const env = {
  ...parsed.data,
  JWT_SECRET: resolvedJwtSecret,
};
