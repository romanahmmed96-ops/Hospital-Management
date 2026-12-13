import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(32),
  REFRESH_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  COOKIE_SECURE: z.enum(['true','false']).default('false'),
  OPENAI_API_KEY: z.preprocess(v => v === '' ? undefined : v, z.string().min(1).optional()),
  OPENAI_MODEL: z.string().min(1).default('gpt-4o-mini'),
  BOOTSTRAP_ADMIN_EMAIL: z.preprocess(v => v === '' ? undefined : v, z.string().email().optional()),
  BOOTSTRAP_ADMIN_PASSWORD: z.preprocess(v => v === '' ? undefined : v, z.string().min(12).optional()),
});
export const env = schema.parse(process.env);
