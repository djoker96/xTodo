import { Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { MyOrganizationController } from './my-organization.controller';
import { PrismaService } from '../prisma.service';

@Module({
  controllers: [OrganizationsController, MyOrganizationController],
  providers: [OrganizationsService, PrismaService],
})
export class OrganizationsModule {}
