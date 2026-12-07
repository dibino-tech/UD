import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserDto } from '@repo/contracts';

type AuthenticatedRequest = Request & { user?: UserDto };
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): UserDto | undefined => context.switchToHttp().getRequest<AuthenticatedRequest>().user);
