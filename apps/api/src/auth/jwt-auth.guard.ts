import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
    status?: any,
  ): TUser {
    const authenticated = super.handleRequest(
      err,
      user,
      info,
      context,
      status,
    ) as any;
    const path = context.switchToHttp().getRequest().path as string;
    if (
      authenticated?.mustChangePassword &&
      path !== '/auth/me' &&
      path !== '/users/me/password'
    ) {
      throw new ForbiddenException('Bạn phải đổi mật khẩu trước khi tiếp tục');
    }
    return authenticated as TUser;
  }
}
