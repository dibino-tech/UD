import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const claimsSchema = z.object({ sub: z.string().min(1), iat: z.number().int(), exp: z.number().int() });
type Claims = z.infer<typeof claimsSchema>;
const encode = (value: string): string => Buffer.from(value).toString('base64url');

@Injectable()
export class AccessTokenService {
  private readonly secret = process.env.JWT_ACCESS_SECRET ?? '';
  private readonly ttlSeconds = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);

  sign(subject: string): string {
    const now = Math.floor(Date.now() / 1000);
    const header = encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = encode(JSON.stringify({ sub: subject, iat: now, exp: now + this.ttlSeconds }));
    const unsigned = `${header}.${payload}`;
    return `${unsigned}.${createHmac('sha256', this.secret).update(unsigned).digest('base64url')}`;
  }

  verify(token: string): Claims {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid access token' });
    const unsigned = `${parts[0]}.${parts[1]}`;
    const expected = createHmac('sha256', this.secret).update(unsigned).digest();
    let supplied: Buffer;
    try { supplied = Buffer.from(parts[2], 'base64url'); } catch { throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid access token' }); }
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid access token' });
    let payload: unknown;
    try { payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid access token' }); }
    const result = claimsSchema.safeParse(payload);
    if (!result.success || result.data.exp <= Math.floor(Date.now() / 1000)) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Expired access token' });
    return result.data;
  }
}
