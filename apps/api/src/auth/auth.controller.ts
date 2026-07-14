import {
  Controller,
  Post,
  Body,
  Res,
  UnauthorizedException,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import type { Response, Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ChatGateway } from '../chat/chat.gateway';
import { emailAddress, requiredSecret } from '../common/validation';
import { Throttle } from '@nestjs/throttler';

function authTokenFromRequest(req: Request): string | undefined {
  const cookieToken = req.cookies?.['auth_token'];
  if (typeof cookieToken === 'string') return cookieToken;

  const authorization = req.headers.authorization;
  const bearerMatch = authorization?.match(/^Bearer\s+(.+)$/i);
  return bearerMatch?.[1];
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post('login')
  @Throttle({
    short: { limit: 5, ttl: 60_000 },
    default: { limit: 5, ttl: 60_000 },
  })
  async login(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const email = emailAddress(body?.email);
    const password = requiredSecret(body?.password, 'Mật khẩu');
    const user = await this.authService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { access_token, user: safeUser } = await this.authService.login(user);

    res.cookie('auth_token', access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 12 * 60 * 60 * 1000,
    });

    return { message: 'Logged in successfully', user: safeUser };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const userId = await this.authService.revokeSessionForToken(
      authTokenFromRequest(req),
    );
    if (userId) this.chatGateway.disconnectUser(userId);
    res.clearCookie('auth_token');
    return { message: 'Logged out successfully' };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@Req() req: Request) {
    return req.user;
  }
}
