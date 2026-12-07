import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as argon2 from 'argon2';
import type { CreateUserInput, ListUsersQuery, Role, UpdateUserInput, UserDto } from '@repo/contracts';
import type { UserRecord } from './users.repository.js';
import { UsersRepository } from './users.repository.js';

const toDto = (user: UserRecord): UserDto => ({ id: user.id, email: user.email, fullName: user.fullName, role: user.role, isActive: user.isActive, lastLoginAt: user.lastLoginAt?.toISOString() ?? null, createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString() });
const conflictCode = (error: unknown): boolean => typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

@Injectable()
export class UsersService {
  constructor(private readonly users: UsersRepository) {}
  async list(query: ListUsersQuery): Promise<{ items: UserDto[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }> {
    const result = await this.users.list(query);
    return { items: result.items.map(toDto), meta: { page: query.page, pageSize: query.pageSize, total: result.total, totalPages: Math.ceil(result.total / query.pageSize) } };
  }
  async get(id: string): Promise<UserDto> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    return toDto(user);
  }
  async create(input: CreateUserInput): Promise<UserDto> {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    try { return toDto(await this.users.create(input, passwordHash)); }
    catch (error) { if (conflictCode(error)) throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Email is already in use' }); throw error; }
  }
  async update(id: string, actorId: string, input: UpdateUserInput): Promise<UserDto> {
    if (id === actorId && ((input.role !== undefined && input.role !== 'ADMIN') || input.isActive === false)) throw new ForbiddenException({ code: 'SELF_MODIFICATION_FORBIDDEN', message: 'You cannot deactivate or demote yourself' });
    const passwordHash = input.password ? await argon2.hash(input.password, { type: argon2.argon2id }) : undefined;
    const { password: _password, ...fields } = input;
    void _password;
    const patch = { ...fields, ...(passwordHash ? { passwordHash } : {}) };
    try {
      const changedAuth = input.isActive === false || input.role !== undefined || input.password !== undefined;
      const result = await this.users.update(id, patch, changedAuth);
      if (result.kind === 'missing') throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
      if (result.kind === 'last-admin') throw new ForbiddenException({ code: 'LAST_ADMIN', message: 'The last active admin cannot be demoted or deactivated' });
      return toDto(result.user);
    } catch (error) { if (conflictCode(error)) throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Email is already in use' }); throw error; }
  }
  async currentUserRole(id: string): Promise<Role | null> { return (await this.users.findById(id))?.role ?? null; }
}
