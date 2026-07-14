import {
  BadRequestException,
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Req,
  Get,
  PayloadTooLargeException,
  Delete,
  Body,
  Param,
  NotFoundException,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { basename, extname, join } from 'path';
import { open, unlink } from 'fs/promises';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma.service';
import type { Request, Response } from 'express';

export const STORAGE_LIMIT_BYTES = 500 * 1024 * 1024; // 500MB per user
export const FILE_LIMIT_BYTES = 25 * 1024 * 1024;
export const CHAT_FILE_LIMIT_BYTES = 10 * 1024 * 1024;
const CHAT_IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
]);
const CHAT_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

const ALLOWED_UPLOADS = new Map<string, Set<string>>([
  ['.png', new Set(['image/png'])],
  ['.jpg', new Set(['image/jpeg'])],
  ['.jpeg', new Set(['image/jpeg'])],
  ['.gif', new Set(['image/gif'])],
  ['.webp', new Set(['image/webp'])],
  ['.pdf', new Set(['application/pdf'])],
  ['.txt', new Set(['text/plain'])],
  ['.csv', new Set(['text/csv', 'application/vnd.ms-excel'])],
  ['.doc', new Set(['application/msword'])],
  [
    '.docx',
    new Set([
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]),
  ],
  ['.xls', new Set(['application/vnd.ms-excel'])],
  [
    '.xlsx',
    new Set([
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]),
  ],
  ['.ppt', new Set(['application/vnd.ms-powerpoint'])],
  [
    '.pptx',
    new Set([
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ]),
  ],
  ['.zip', new Set(['application/zip', 'application/x-zip-compressed'])],
  ['.mp4', new Set(['video/mp4'])],
  ['.webm', new Set(['video/webm'])],
  ['.ogg', new Set(['video/ogg'])],
]);

export const isAllowedUpload = (name: string, mimeType: string) =>
  ALLOWED_UPLOADS.get(extname(name).toLowerCase())?.has(
    mimeType.toLowerCase(),
  ) ?? false;

export function hasValidFileSignature(name: string, bytes: Buffer): boolean {
  const extension = extname(name).toLowerCase();
  const startsWith = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);
  switch (extension) {
    case '.png':
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case '.jpg':
    case '.jpeg':
      return startsWith(0xff, 0xd8, 0xff);
    case '.gif':
      return bytes.subarray(0, 4).toString('ascii') === 'GIF8';
    case '.webp':
      return (
        bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytes.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.pdf':
      return bytes.subarray(0, 5).toString('ascii') === '%PDF-';
    case '.zip':
    case '.docx':
    case '.xlsx':
    case '.pptx':
      return startsWith(0x50, 0x4b);
    case '.doc':
    case '.xls':
    case '.ppt':
      return startsWith(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    case '.mp4':
      return bytes.subarray(4, 8).toString('ascii') === 'ftyp';
    case '.webm':
      return startsWith(0x1a, 0x45, 0xdf, 0xa3);
    case '.ogg':
      return bytes.subarray(0, 4).toString('ascii') === 'OggS';
    case '.txt':
    case '.csv':
      return !bytes.includes(0);
    default:
      return false;
  }
}

async function validateStoredFile(file: Express.Multer.File) {
  const handle = await open(file.path, 'r');
  try {
    const buffer = Buffer.alloc(Math.min(file.size || 4096, 4096));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (
      !hasValidFileSignature(file.originalname, buffer.subarray(0, bytesRead))
    ) {
      throw new BadRequestException(
        'Nội dung tệp không khớp với định dạng đã khai báo',
      );
    }
  } finally {
    await handle.close();
  }
}

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!isAllowedUpload(file.originalname, file.mimetype)) {
    return callback(
      new BadRequestException('Định dạng tệp không được hỗ trợ'),
      false,
    );
  }
  callback(null, true);
};

const uploadStorage = diskStorage({
  destination: './uploads',
  filename: (req, file, callback) => {
    callback(
      null,
      `${randomUUID()}${extname(file.originalname).toLowerCase()}`,
    );
  },
});

@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private prisma: PrismaService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: uploadStorage,
      limits: { fileSize: FILE_LIMIT_BYTES },
      fileFilter,
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('Vui lòng chọn tệp để tải lên.');
    try {
      await validateStoredFile(file);
    } catch (error) {
      await unlink(file.path).catch(() => {});
      throw error;
    }
    const userId = (req.user as any).id;
    const url = `/uploads/${file.filename}`;
    let attachment;
    try {
      attachment = await this.prisma.$transaction(async (tx) => {
        // Serialize quota reservations for one uploader; PostgreSQL releases
        // this advisory lock automatically when the transaction ends.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
        const aggregate = await tx.attachment.aggregate({
          _sum: { size: true },
          where: { uploaderId: userId },
        });
        const used = aggregate._sum.size ?? 0;
        if (used + file.size > STORAGE_LIMIT_BYTES) {
          throw new PayloadTooLargeException(
            'Dung lượng của bạn không còn trống để lưu trữ tệp tin.',
          );
        }
        return tx.attachment.create({
          data: {
            filename: file.originalname,
            url,
            size: file.size,
            mimetype: file.mimetype,
            uploaderId: userId,
          },
        });
      });
    } catch (error) {
      await unlink(file.path).catch(() => {});
      throw error;
    }
    return { url, attachment };
  }

  @Post('chat-upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: uploadStorage,
      limits: { fileSize: CHAT_FILE_LIMIT_BYTES },
      fileFilter,
    }),
  )
  async uploadChatFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('kind') kind: string,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('Vui lòng chọn tệp để tải lên.');
    if (file.size > CHAT_FILE_LIMIT_BYTES) {
      await unlink(file.path).catch(() => {});
      throw new PayloadTooLargeException('Tệp chat không được vượt quá 10 MB.');
    }
    if (
      kind === 'image' &&
      (!CHAT_IMAGE_EXTENSIONS.has(extname(file.originalname).toLowerCase()) ||
        !CHAT_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase()))
    ) {
      await unlink(file.path).catch(() => {});
      throw new BadRequestException(
        'Ảnh phải có định dạng PNG, JPG, JPEG, GIF hoặc WEBP.',
      );
    }
    return this.uploadFile(file, req);
  }

  private async getUsedBytes(userId: string): Promise<number> {
    const agg = await this.prisma.attachment.aggregate({
      _sum: { size: true },
      where: { uploaderId: userId },
    });
    return agg._sum.size ?? 0;
  }

  @Get()
  async getFiles(@Req() req: Request) {
    const userId = (req.user as any).id;
    const [files, usedBytes] = await Promise.all([
      this.prisma.attachment.findMany({
        where: { uploaderId: userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.getUsedBytes(userId),
    ]);
    return { files, usedBytes, limitBytes: STORAGE_LIMIT_BYTES };
  }

  @Delete()
  async deleteFiles(@Body() body: { ids?: string[] }, @Req() req: Request) {
    const userId = (req.user as any).id;
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    if (ids.length === 0) return { deleted: 0 };
    if (ids.length > 100)
      throw new BadRequestException('Chỉ được xóa tối đa 100 tệp mỗi lần');

    const owned = await this.prisma.attachment.findMany({
      where: { id: { in: ids }, uploaderId: userId },
    });
    if (owned.length === 0) return { deleted: 0 };

    await this.prisma.attachment.deleteMany({
      where: { id: { in: owned.map((f) => f.id) } },
    });
    // urls look like /uploads/<name>; files live at <cwd>/uploads/<name>
    await Promise.all(
      owned.map((f) => unlink(join(process.cwd(), f.url)).catch(() => {})),
    );
    return { deleted: owned.length };
  }
}

@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private prisma: PrismaService) {}

  @Get(':filename')
  async readFile(
    @Param('filename') filename: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (basename(filename) !== filename) throw new NotFoundException();
    const url = `/uploads/${filename}`;
    const file = await this.prisma.attachment.findFirst({ where: { url } });
    if (!file || !file.mimetype || !isAllowedUpload(filename, file.mimetype)) {
      throw new NotFoundException('Không tìm thấy tệp');
    }

    const user = req.user as any;
    if (!user.isSuperAdmin && file.uploaderId !== user.id) {
      const [avatar, logo, chatMessage] = await Promise.all([
        this.prisma.user.findFirst({
          where: { organizationId: user.organizationId, avatarUrl: url },
          select: { id: true },
        }),
        this.prisma.organization.findFirst({
          where: { id: user.organizationId, logoUrl: url },
          select: { id: true },
        }),
        this.prisma.chatMessage.findFirst({
          where: {
            contentJson: { path: ['fileUrl'], equals: url },
            thread: {
              members: { some: { userId: user.id } },
            },
          },
          select: { id: true },
        }),
      ]);
      if (!avatar && !logo && !chatMessage)
        throw new NotFoundException('Không tìm thấy tệp');
    }

    res.setHeader('Content-Type', file.mimetype);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const disposition =
      file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf'
        ? 'inline'
        : 'attachment';
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
    );
    return res.sendFile(join(process.cwd(), 'uploads', filename));
  }
}
