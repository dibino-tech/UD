import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

export type RefreshRecord = { id: string; tokenHash: string; familyId: string; userId: string; expiresAt: Date; revokedAt: Date | null };
export abstract class RefreshTokensRepository {
  abstract create(tokenHash: string, familyId: string, userId: string, expiresAt: Date): Promise<void>;
  abstract find(tokenHash: string): Promise<RefreshRecord | null>;
  abstract rotate(id: string, nextHash: string, familyId: string, userId: string, expiresAt: Date): Promise<boolean>;
  abstract revokeFamily(familyId: string, at: Date): Promise<void>;
  abstract revokeUser(userId: string, at: Date): Promise<void>;
}

@Injectable()
export class PrismaRefreshTokensRepository extends RefreshTokensRepository {
  constructor(private readonly prisma: PrismaService) { super(); }
  override async create(tokenHash: string, familyId: string, userId: string, expiresAt: Date): Promise<void> {
    await this.prisma.refreshToken.create({ data: { tokenHash, familyId, userId, expiresAt } });
  }
  override async find(tokenHash: string): Promise<RefreshRecord | null> { return await this.prisma.refreshToken.findUnique({ where: { tokenHash } }); }
  override async rotate(id: string, nextHash: string, familyId: string, userId: string, expiresAt: Date): Promise<boolean> {
    return await this.prisma.$transaction(async (tx) => {
      const result = await tx.refreshToken.updateMany({ where: { id, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
      if (result.count !== 1) return false;
      await tx.refreshToken.create({ data: { tokenHash: nextHash, familyId, userId, expiresAt } });
      return true;
    });
  }
  override async revokeFamily(familyId: string, at: Date): Promise<void> { await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: at } }); }
  override async revokeUser(userId: string, at: Date): Promise<void> { await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: at } }); }
}
