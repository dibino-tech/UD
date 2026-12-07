import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes, createHash } from 'node:crypto';
import * as argon2 from 'argon2';
import type { LoginInput, UserDto } from '@repo/contracts';
import { UsersRepository } from '../users/users.repository.js';
import { RefreshTokensRepository } from './refresh-tokens.repository.js';
import { AccessTokenService } from './access-token.service.js';

export type SessionResult = { accessToken: string; refreshToken: string; user: UserDto };
const toDto = (record: { id: string; email: string; fullName: string; role: UserDto['role']; isActive: boolean; lastLoginAt: Date | null; createdAt: Date; updatedAt: Date }): UserDto => ({ id: record.id, email: record.email, fullName: record.fullName, role: record.role, isActive: record.isActive, lastLoginAt: record.lastLoginAt?.toISOString() ?? null, createdAt: record.createdAt.toISOString(), updatedAt: record.updatedAt.toISOString() });
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
const unauthorized = (): UnauthorizedException => new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomBytes(32).toString('hex'));
  private readonly refreshTtlDays = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 14);
  constructor(private readonly users: UsersRepository, private readonly refreshTokens: RefreshTokensRepository, private readonly accessTokens: AccessTokenService) {}

  async login(input: LoginInput): Promise<SessionResult> {
    const user = await this.users.findByEmail(input.email);
    if (!user) { await argon2.verify(await this.dummyHash, input.password); throw unauthorized(); }
    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid || !user.isActive) throw unauthorized();
    const now = new Date();
    await this.users.updateLastLogin(user.id, now);
    return this.createSession({ ...user, lastLoginAt: now });
  }

  async refresh(rawToken: string | undefined): Promise<SessionResult> {
    if (!rawToken) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' });
    const record = await this.refreshTokens.find(hashToken(rawToken));
    if (!record) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' });
    if (record.revokedAt) { await this.refreshTokens.revokeFamily(record.familyId, new Date()); throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' }); }
    if (record.expiresAt <= new Date()) { await this.refreshTokens.revokeFamily(record.familyId, new Date()); throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' }); }
    const user = await this.users.findById(record.userId);
    if (!user || !user.isActive) { await this.refreshTokens.revokeFamily(record.familyId, new Date()); throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' }); }
    const next = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 86_400_000);
    const rotated = await this.refreshTokens.rotate(record.id, hashToken(next), record.familyId, record.userId, expiresAt);
    if (!rotated) { await this.refreshTokens.revokeFamily(record.familyId, new Date()); throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session expired' }); }
    return { accessToken: this.accessTokens.sign(user.id), refreshToken: next, user: toDto(user) };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const record = await this.refreshTokens.find(hashToken(rawToken));
    if (record) await this.refreshTokens.revokeFamily(record.familyId, new Date());
  }

  private async createSession(user: { id: string; email: string; fullName: string; role: UserDto['role']; isActive: boolean; lastLoginAt: Date | null; createdAt: Date; updatedAt: Date }): Promise<SessionResult> {
    const refreshToken = randomBytes(48).toString('base64url');
    const familyId = randomBytes(18).toString('base64url');
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 86_400_000);
    await this.refreshTokens.create(hashToken(refreshToken), familyId, user.id, expiresAt);
    return { accessToken: this.accessTokens.sign(user.id), refreshToken, user: toDto(user) };
  }
}
