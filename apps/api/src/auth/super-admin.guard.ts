import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

// Chặn mọi request không phải super-admin nền tảng. Dùng cho các endpoint quản lý
// công ty (organizations). Đặt sau JwtAuthGuard để req.user đã có.
@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();
    if (!user?.isSuperAdmin) {
      throw new ForbiddenException('Chỉ super-admin nền tảng mới có quyền này');
    }
    return true;
  }
}
