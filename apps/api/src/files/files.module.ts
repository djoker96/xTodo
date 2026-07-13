import { Module } from '@nestjs/common';
import { FilesController, UploadsController } from './files.controller';
import { PrismaService } from '../prisma.service';

@Module({
  controllers: [FilesController, UploadsController],
  providers: [PrismaService],
})
export class FilesModule {}
