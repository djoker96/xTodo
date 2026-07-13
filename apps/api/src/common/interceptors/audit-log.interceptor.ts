import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const { method, url, user, body, ip, headers } = req;

    // Only log mutating requests
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const startTime = Date.now();
      return next.handle().pipe(
        tap(() => {
          const endTime = Date.now();
          const executionTime = endTime - startTime;

          this.prisma.auditLog
            .create({
              data: {
                userId: user?.id || null,
                organizationId: user?.organizationId || null,
                action: `${method} ${url}`,
                entity: url.split('/')[1] || 'unknown',
                details: {
                  bodyKeys:
                    body && typeof body === 'object' ? Object.keys(body) : [],
                  executionTimeMs: executionTime,
                },
                ipAddress: ip || headers['x-forwarded-for'] || 'unknown',
                userAgent: headers['user-agent'] || 'unknown',
              },
            })
            .catch((err) => console.error('Failed to log audit:', err));
        }),
      );
    }

    return next.handle();
  }
}
