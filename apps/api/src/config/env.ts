import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(14),
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
});

export type AppEnv = z.infer<typeof envSchema>;
export function validateEnv(input: Record<string, unknown>): AppEnv {
  return envSchema.parse(input);
}
