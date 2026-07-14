import { Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { MyOrganizationController } from './my-organization.controller';
import { PrismaService } from '../prisma.service';
import { ChatModule } from '../chat/chat.module';

@Module({
  imports: [ChatModule],
  controllers: [OrganizationsController, MyOrganizationController],
  providers: [OrganizationsService, PrismaService],
})
export class OrganizationsModule {}
