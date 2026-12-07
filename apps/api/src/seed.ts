import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const seedSchema = z.object({ SEED_ADMIN_EMAIL: z.string().email().transform((email) => email.toLowerCase()), SEED_ADMIN_PASSWORD: z.string().min(8), SEED_ADMIN_NAME: z.string().min(1) });
const env = seedSchema.parse(process.env);
const prisma = new PrismaClient();

async function seed(): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { email: env.SEED_ADMIN_EMAIL } });
  if (!existing) {
    await prisma.user.create({ data: { email: env.SEED_ADMIN_EMAIL, fullName: env.SEED_ADMIN_NAME, passwordHash: await argon2.hash(env.SEED_ADMIN_PASSWORD, { type: argon2.argon2id }), role: 'ADMIN' } });
    console.info('Initial admin created.');
  } else console.info('Initial admin already exists.');
}

void seed().finally(async () => { await prisma.$disconnect(); });
