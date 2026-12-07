import { Module } from '@nestjs/common';
import { PrismaUsersRepository } from './prisma-users.repository.js';
import { UsersRepository } from './users.repository.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [UsersController],
  providers: [UsersService, { provide: UsersRepository, useClass: PrismaUsersRepository }],
  exports: [UsersRepository, UsersService],
})
export class UsersModule {}
