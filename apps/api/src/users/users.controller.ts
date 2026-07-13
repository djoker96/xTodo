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
  BadRequestException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@9chum/shared';
import { uploadPath } from '../common/validation';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
  updateMyPassword(@Body() body: any, @Req() req: any) {
    return this.usersService.changePassword(
      req.user.id,
      body.oldPassword,
      body.newPassword,
    );
  }

  @Roles(Role.ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Put(':id')
  update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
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
    return this.usersService.update(id, data);
  }

  @Roles(Role.ADMIN)
  @Put(':id/reset-password')
  resetPassword(@Param('id') id: string, @Req() req: any) {
    if (id === req.user.id) {
      throw new BadRequestException('Không thể tự đặt lại mật khẩu của mình');
    }
    return this.usersService.resetPassword(id);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    if (id === req.user.id) {
      throw new BadRequestException('Không thể xoá tài khoản của chính mình');
    }
    return this.usersService.remove(id);
  }
}
