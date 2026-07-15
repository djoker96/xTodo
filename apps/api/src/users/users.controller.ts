import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Put,
  Delete,
  Req,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { AuthService } from '../auth/auth.service';
import { ChatGateway } from '../chat/chat.gateway';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@9chum/shared';
import { uploadPath } from '../common/validation';
import type { Response } from 'express';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('directory')
  getDirectory() {
    return this.usersService.getDirectory();
  }

  @Get('directory/:id')
  getDirectoryUser(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Roles(Role.ADMIN)
  @Post()
  create(@Body() body: any, @Req() req: any) {
    return this.usersService.create(body, req.user.organizationId);
  }

  @Put('me/profile')
  updateMyProfile(@Body() body: any, @Req() req: any) {
    const allowedUpdates: any = {
      avatarUrl:
        body.avatarUrl === undefined
          ? undefined
          : uploadPath(body.avatarUrl, 'Ảnh đại diện'),
      emailNotifications: body.emailNotifications,
      fullName: body.fullName,
    };
    if (body.dateOfBirth !== undefined) {
      allowedUpdates.dateOfBirth = body.dateOfBirth
        ? new Date(body.dateOfBirth)
        : null;
    }
    if (body.joinDate !== undefined) {
      allowedUpdates.joinDate = body.joinDate ? new Date(body.joinDate) : null;
    }
    if (
      allowedUpdates.emailNotifications !== undefined &&
      typeof allowedUpdates.emailNotifications !== 'boolean'
    ) {
      throw new BadRequestException('Tùy chọn email không hợp lệ');
    }
    return this.usersService.update(req.user.id, allowedUpdates);
  }

  @Put('me/password')
  async updateMyPassword(
    @Body() body: any,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.usersService.changePassword(
      req.user.id,
      body.oldPassword,
      body.newPassword,
    );
    const { access_token, user } = await this.authService.login({
      ...req.user,
      mustChangePassword: false,
      sessionVersion: result.sessionVersion,
    });
    res.cookie('auth_token', access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 12 * 60 * 60 * 1000,
    });
    this.chatGateway.disconnectUser(req.user.id);
    return { success: true, user };
  }

  @Roles(Role.ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Put(':id')
  async update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    // Whitelist admin-editable fields (avoid mass assignment)
    const data: any = {};
    if (body.fullName !== undefined) data.fullName = body.fullName;
    if (body.role !== undefined) data.role = body.role;
    if (body.status !== undefined) data.status = body.status;

    // Prevent admin from locking themselves out
    if (id === req.user.id) {
      if (data.role !== undefined && data.role !== Role.ADMIN) {
        throw new BadRequestException(
          'Không thể tự hạ quyền tài khoản của mình',
        );
      }
      if (data.status !== undefined && data.status !== 'ACTIVE') {
        throw new BadRequestException(
          'Không thể tự vô hiệu hoá tài khoản của mình',
        );
      }
    }
    const updated = await this.usersService.update(id, data);
    if (
      id !== req.user.id &&
      (data.role !== undefined || data.status !== undefined)
    ) {
      this.chatGateway.disconnectUser(id);
    }
    return updated;
  }

  @Roles(Role.ADMIN)
  @Put(':id/reset-password')
  async resetPassword(@Param('id') id: string, @Req() req: any) {
    if (id === req.user.id) {
      throw new BadRequestException('Không thể tự đặt lại mật khẩu của mình');
    }
    const result = await this.usersService.resetPassword(id);
    this.chatGateway.disconnectUser(id);
    return result;
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    if (id === req.user.id) {
      throw new BadRequestException('Không thể xoá tài khoản của chính mình');
    }
    const result = await this.usersService.remove(id, req.user.id);
    this.chatGateway.disconnectUser(id);
    return result;
  }
}
