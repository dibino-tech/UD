import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { loginSchema } from '@repo/contracts';
import type { LoginInput, UserDto } from '@repo/contracts';
import { ZodBodyPipe } from '../../common/zod-body.pipe.js';
import { CurrentUser } from './current-user.decorator.js';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';

const cookieName = 'refresh_token';
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  private cookieOptions(): { httpOnly: true; secure: boolean; sameSite: 'strict'; path: string; maxAge: number } {
    return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/v1/auth', maxAge: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 14) * 86_400_000 };
  }
  @Public() @Post('login')
  async login(@Body(new ZodBodyPipe(loginSchema)) input: LoginInput, @Res({ passthrough: true }) response: Response): Promise<{ accessToken: string; user: UserDto }> {
    const session = await this.auth.login(input);
    response.cookie(cookieName, session.refreshToken, this.cookieOptions());
    return { accessToken: session.accessToken, user: session.user };
  }
  @Public() @Post('refresh')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<{ accessToken: string; user: UserDto }> {
    try {
      const session = await this.auth.refresh(request.cookies?.[cookieName]);
      response.cookie(cookieName, session.refreshToken, this.cookieOptions());
      return { accessToken: session.accessToken, user: session.user };
    } catch (error) {
      response.clearCookie(cookieName, { ...this.cookieOptions(), maxAge: undefined });
      throw error;
    }
  }
  @Public() @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<{ success: true }> {
    await this.auth.logout(request.cookies?.[cookieName]);
    response.clearCookie(cookieName, { ...this.cookieOptions(), maxAge: undefined });
    return { success: true };
  }
  @Get('me') getMe(@CurrentUser() user: UserDto): UserDto { return user; }
}
