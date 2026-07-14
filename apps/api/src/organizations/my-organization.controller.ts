import {
  Controller,
  Patch,
  Body,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { Request } from 'express';

// Self-service cho ADMIN công ty (KHÔNG super-admin). Base path riêng để tránh
// đụng SuperAdminGuard cấp class của OrganizationsController.
@UseGuards(JwtAuthGuard)
@Controller('my-organization')
export class MyOrganizationController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Patch('logo')
  async updateLogo(
    @Body() body: { logoUrl?: string | null },
    @Req() req: Request,
  ) {
    const user = req.user as any;
    if (user?.role !== 'ADMIN' || !user?.organizationId) {
      throw new ForbiddenException('Chỉ admin công ty mới đổi được logo');
    }
    return this.organizationsService.updateCurrentLogo(
      user.organizationId,
      user.id,
      body.logoUrl ?? null,
    );
  }
}
