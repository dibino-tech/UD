import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CreateUserInput, ListUsersQuery } from '@repo/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { UserPatch, UserRecord, UserUpdateResult, UserListResult } from './users.repository.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class PrismaUsersRepository extends UsersRepository {
  constructor(private readonly prisma: PrismaService) { super(); }
  override async findByEmail(email: string): Promise<UserRecord | null> { return await this.prisma.user.findUnique({ where: { email } }); }
  override async findById(id: string): Promise<UserRecord | null> { return await this.prisma.user.findUnique({ where: { id } }); }
  override async create(input: CreateUserInput, passwordHash: string): Promise<UserRecord> {
    return await this.prisma.user.create({ data: { email: input.email, fullName: input.fullName, role: input.role, passwordHash } });
  }
  override async update(id: string, patch: UserPatch, revokeSessions: boolean): Promise<UserUpdateResult> {
    return await this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id } });
      if (!current) return { kind: 'missing' };
      const demotesOrDeactivatesAdmin = current.role === 'ADMIN' && current.isActive && ((patch.role !== undefined && patch.role !== 'ADMIN') || patch.isActive === false);
      if (demotesOrDeactivatesAdmin) {
        const otherActiveAdmins = await tx.user.count({ where: { id: { not: id }, role: 'ADMIN', isActive: true } });
        if (otherActiveAdmins === 0) return { kind: 'last-admin' };
      }
      const data: Prisma.UserUpdateInput = { ...patch };
      const user = await tx.user.update({ where: { id }, data });
      if (revokeSessions) await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      return { kind: 'updated', user };
    });
  }
  override async updateLastLogin(id: string, at: Date): Promise<void> { await this.prisma.user.update({ where: { id }, data: { lastLoginAt: at } }); }
  override async list(query: ListUsersQuery): Promise<UserListResult> {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}), ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.search ? { OR: [{ fullName: { contains: query.search, mode: 'insensitive' } }, { email: { contains: query.search, mode: 'insensitive' } }] } : {}),
    };
    const orderBy: Prisma.UserOrderByWithRelationInput = query.sortBy === 'fullName'
      ? { fullName: query.sortOrder }
      : query.sortBy === 'email' ? { email: query.sortOrder } : { createdAt: query.sortOrder };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, orderBy, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total };
  }
}
