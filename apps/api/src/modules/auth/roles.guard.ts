import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role, UserDto } from '@repo/contracts';
import { ROLES } from './roles.decorator.js';

type RequestWithUser = Request & { user?: UserDto };
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (request.user && roles.includes(request.user.role)) return true;
    throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
  }
}
