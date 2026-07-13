import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@9chum/shared';
import { SuperAdminGuard } from '../auth/super-admin.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('domain')
  getDomain() {
    return this.settingsService.getDomain();
  }

  @Roles(Role.ADMIN)
  @UseGuards(SuperAdminGuard)
  @Put('domain')
  setDomain(@Body('domain') domain: string) {
    return this.settingsService.setDomain(domain);
  }
}
