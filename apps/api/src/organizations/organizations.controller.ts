import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { ChatGateway } from '../chat/chat.gateway';

@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly organizationsService: OrganizationsService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get()
  findAll() {
    return this.organizationsService.findAll();
  }

  @Post()
  create(@Body() body: any) {
    return this.organizationsService.create(body);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: any) {
    const organization = await this.organizationsService.update(id, body);
    if (body.isActive === false) {
      this.chatGateway.disconnectOrganization(organization.id);
    }
    return organization;
  }

  @Get(':id/admins')
  listAdmins(@Param('id') id: string) {
    return this.organizationsService.listAdmins(id);
  }

  @Post(':id/admins')
  addAdmin(@Param('id') id: string, @Body() body: any) {
    return this.organizationsService.addAdmin(id, body);
  }

  @Patch(':id/admins/:userId')
  async updateAdmin(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() body: any,
  ) {
    const admin = await this.organizationsService.updateAdmin(id, userId, body);
    if (
      body.password ||
      body.status === 'ACTIVE' ||
      body.status === 'INACTIVE'
    ) {
      this.chatGateway.disconnectUser(userId);
    }
    return admin;
  }
}
