import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@9chum/shared';
import type { Request, Response } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(@Body() body: any, @Req() req: Request) {
    const u = req.user as any;
    return this.tasksService.create(body, u.id, u.organizationId);
  }

  @Get()
  findAll(@Req() req: Request) {
    return this.tasksService.findAll((req.user as any).id);
  }

  @Get('export')
  exportTasks(@Req() req: Request & { res: Response }) {
    const res = req.res;
    return this.tasksService.exportTasksToCsv(res);
  }

  @Get('trash')
  findAllTrash() {
    return this.tasksService.findAllTrash();
  }

  @Get('archive')
  findAllArchived() {
    return this.tasksService.findAllArchived();
  }

  @Get('search')
  searchTasks(@Req() req: Request) {
    const q = req.query.q as string;
    return this.tasksService.searchTasks(q || '');
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: Request) {
    return this.tasksService.findOne(id, (req.user as any).id);
  }

  @Get(':id/comments')
  getComments(@Param('id') id: string) {
    return this.tasksService.getComments(id);
  }

  @Post(':id/comments')
  createComment(
    @Param('id') id: string,
    @Body()
    data: { contentJson: any; contentText: string; mentions?: string[] },
    @Req() req: any,
  ) {
    return this.tasksService.createComment(
      id,
      req.user.id,
      data.contentJson,
      data.contentText,
      data.mentions,
    );
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: any,
    @Req() req: Request,
  ) {
    return this.tasksService.updateStatus(id, status, (req.user as any).id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: any, @Req() req: Request) {
    return this.tasksService.update(id, body, (req.user as any).id);
  }

  @Delete(':id')
  softDelete(@Param('id') id: string, @Req() req: Request) {
    return this.tasksService.softDelete(id, (req.user as any).id);
  }

  @Post(':id/restore')
  restore(@Param('id') id: string, @Req() req: Request) {
    return this.tasksService.restore(id, (req.user as any).id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Delete(':id/hard')
  hardDelete(@Param('id') id: string) {
    return this.tasksService.hardDelete(id);
  }
}
