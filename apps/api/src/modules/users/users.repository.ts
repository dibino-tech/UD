import type { CreateUserInput, ListUsersQuery, Role, UpdateUserInput } from '@repo/contracts';

export type UserRecord = {
  id: string; email: string; fullName: string; passwordHash: string; role: Role; isActive: boolean;
  lastLoginAt: Date | null; createdAt: Date; updatedAt: Date;
};
export type SafeUserRecord = Omit<UserRecord, 'passwordHash'>;
export type UserPatch = Omit<UpdateUserInput, 'password'> & { passwordHash?: string };
export type UserUpdateResult = { kind: 'updated'; user: UserRecord } | { kind: 'missing' } | { kind: 'last-admin' };
export type UserListResult = { items: UserRecord[]; total: number };

export abstract class UsersRepository {
  abstract findByEmail(email: string): Promise<UserRecord | null>;
  abstract findById(id: string): Promise<UserRecord | null>;
  abstract create(input: CreateUserInput, passwordHash: string): Promise<UserRecord>;
  abstract update(id: string, patch: UserPatch, revokeSessions: boolean): Promise<UserUpdateResult>;
  abstract updateLastLogin(id: string, at: Date): Promise<void>;
  abstract list(query: ListUsersQuery): Promise<UserListResult>;
}
