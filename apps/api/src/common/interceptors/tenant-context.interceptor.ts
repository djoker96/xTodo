import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tenantStorage } from '../tenant-context';

// Mở AsyncLocalStorage cho phần còn lại của request (bao trùm handler + các
// interceptor bên trong). Đăng ký TRƯỚC AuditLogInterceptor để org id sẵn khi
// ghi audit. Request không đăng nhập (không có req.user) → không mở store.
@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user) return next.handle();

    return new Observable((subscriber) => {
      tenantStorage.run(
        {
          organizationId: user.organizationId ?? null,
          isSuperAdmin: !!user.isSuperAdmin,
        },
        () => {
          next.handle().subscribe(subscriber);
        },
      );
    });
  }
}
