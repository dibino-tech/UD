import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { UserDto } from '@repo/contracts';
import { UsersRepository } from '../users/users.repository.js';
import { AccessTokenService } from './access-token.service.js';
import { IS_PUBLIC } from './public.decorator.js';

type RequestWithUser = Request & { user?: UserDto };
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly tokens: AccessTokenService, private readonly users: UsersRepository) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Authentication required' });
    const claims = this.tokens.verify(authorization.slice(7));
    const record = await this.users.findById(claims.sub);
    if (!record || !record.isActive) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Authentication required' });
    request.user = { id: record.id, email: record.email, fullName: record.fullName, role: record.role, isActive: record.isActive, lastLoginAt: record.lastLoginAt?.toISOString() ?? null, createdAt: record.createdAt.toISOString(), updatedAt: record.updatedAt.toISOString() };
    return true;
  }
}
