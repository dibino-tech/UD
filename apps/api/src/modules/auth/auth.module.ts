import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AccessTokenService } from './access-token.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PrismaRefreshTokensRepository, RefreshTokensRepository } from './refresh-tokens.repository.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AccessTokenService, AuthService, { provide: RefreshTokensRepository, useClass: PrismaRefreshTokensRepository }],
  exports: [AccessTokenService],
})
export class AuthModule {}
