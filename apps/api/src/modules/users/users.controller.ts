import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { createUserSchema, listUsersQuerySchema, updateUserSchema, userIdSchema } from '@repo/contracts';
import type { CreateUserInput, ListUsersQuery, UpdateUserInput, UserDto } from '@repo/contracts';
import { ZodBodyPipe } from '../../common/zod-body.pipe.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { UsersService } from './users.service.js';

@Controller('users')
@Roles('ADMIN')
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() list(@Query(new ZodBodyPipe(listUsersQuerySchema)) query: ListUsersQuery): ReturnType<UsersService['list']> { return this.users.list(query); }
  @Get(':id') get(@Param('id', new ZodBodyPipe(userIdSchema)) id: string): Promise<UserDto> { return this.users.get(id); }
  @Post() create(@Body(new ZodBodyPipe(createUserSchema)) input: CreateUserInput): Promise<UserDto> { return this.users.create(input); }
  @Patch(':id') update(@Param('id', new ZodBodyPipe(userIdSchema)) id: string, @CurrentUser() actor: UserDto, @Body(new ZodBodyPipe(updateUserSchema)) input: UpdateUserInput): Promise<UserDto> { return this.users.update(id, actor.id, input); }
}
