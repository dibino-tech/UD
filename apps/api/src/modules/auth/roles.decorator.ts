import { SetMetadata } from '@nestjs/common';
import type { Role } from '@repo/contracts';
export const ROLES = 'roles';
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES, roles);
