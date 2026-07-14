import { Test } from '@nestjs/testing';
import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  CHAT_FILE_LIMIT_BYTES,
  FilesController,
  UploadsController,
  hasValidFileSignature,
  isAllowedUpload,
  STORAGE_LIMIT_BYTES,
} from './files.controller';
import { PrismaService } from '../prisma.service';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const req = { user: { id: 'user-1' } } as any;

describe('FilesController', () => {
  it('rejects active content and accepts supported safe formats', () => {
    expect(isAllowedUpload('payload.js', 'application/javascript')).toBe(false);
    expect(isAllowedUpload('payload.html', 'text/html')).toBe(false);
    expect(isAllowedUpload('payload.svg', 'image/svg+xml')).toBe(false);
    expect(isAllowedUpload('photo.png', 'image/png')).toBe(true);
    expect(isAllowedUpload('report.pdf', 'application/pdf')).toBe(true);
  });

  it('checks magic bytes instead of trusting browser MIME metadata', () => {
    expect(hasValidFileSignature('image.png', Buffer.from('not a png'))).toBe(
      false,
    );
    expect(
      hasValidFileSignature(
        'image.png',
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe(true);
    expect(hasValidFileSignature('report.pdf', Buffer.from('%PDF-1.7'))).toBe(
      true,
    );
  });

  let controller: FilesController;
  let tempDir: string;
  let textPath: string;
  let webpPath: string;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      attachment: {
        aggregate: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      $executeRaw: jest.fn(),
    };
    prisma.$transaction = jest.fn(async (callback) => callback(prisma));
    const module = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    controller = module.get(FilesController);
    tempDir = await mkdtemp(join(tmpdir(), 'xmanager-files-'));
    textPath = join(tempDir, 'x.txt');
    webpPath = join(tempDir, 'x.webp');
    await writeFile(textPath, 'safe text');
    await writeFile(webpPath, Buffer.from('RIFF\u0004\u0000\u0000\u0000WEBP'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('getFiles', () => {
    it('returns only own files with usage info', async () => {
      prisma.attachment.findMany.mockResolvedValue([{ id: 'a1' }]);
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: 123 } });

      const res = await controller.getFiles(req);

      expect(prisma.attachment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { uploaderId: 'user-1' } }),
      );
      expect(res).toEqual({
        files: [{ id: 'a1' }],
        usedBytes: 123,
        limitBytes: STORAGE_LIMIT_BYTES,
      });
    });

    it('treats null aggregate sum as 0 used bytes', async () => {
      prisma.attachment.findMany.mockResolvedValue([]);
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: null } });

      const res = await controller.getFiles(req);

      expect(res.usedBytes).toBe(0);
    });
  });

  describe('uploadFile', () => {
    const makeFile = (
      size: number,
      originalname = 'a.txt',
      mimetype = 'text/plain',
      path = textPath,
    ) =>
      ({
        originalname,
        filename: 'x.txt',
        path,
        size,
        mimetype,
      }) as any;

    it('rejects the upload when the quota is exceeded', async () => {
      prisma.attachment.aggregate.mockResolvedValue({
        _sum: { size: STORAGE_LIMIT_BYTES },
      });

      const upload = controller.uploadFile(makeFile(1), req);
      await expect(upload).rejects.toThrow(PayloadTooLargeException);
      await expect(upload).rejects.toThrow(
        'Dung lượng của bạn không còn trống để lưu trữ tệp tin.',
      );
      expect(prisma.attachment.create).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('accepts an upload that fits in the remaining quota', async () => {
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: 1000 } });
      prisma.attachment.create.mockResolvedValue({ id: 'a1' });

      const res = await controller.uploadFile(makeFile(500), req);

      expect(prisma.attachment.create).toHaveBeenCalledWith({
        data: {
          filename: 'a.txt',
          url: '/uploads/x.txt',
          size: 500,
          mimetype: 'text/plain',
          uploaderId: 'user-1',
        },
      });
      expect(res.url).toBe('/uploads/x.txt');
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('rejects a chat file larger than 10 MB', async () => {
      await expect(
        controller.uploadChatFile(
          makeFile(CHAT_FILE_LIMIT_BYTES + 1),
          'file',
          req,
        ),
      ).rejects.toThrow(PayloadTooLargeException);
      expect(prisma.attachment.create).not.toHaveBeenCalled();
    });

    it('validates the image picker format while the file picker remains unrestricted', async () => {
      await expect(
        controller.uploadChatFile(
          makeFile(10, 'bad.pdf', 'application/pdf'),
          'image',
          req,
        ),
      ).rejects.toThrow(BadRequestException);

      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: 0 } });
      prisma.attachment.create.mockResolvedValue({ id: 'image-1' });
      await expect(
        controller.uploadChatFile(
          makeFile(12, 'photo.webp', 'image/webp', webpPath),
          'image',
          req,
        ),
      ).resolves.toEqual(expect.objectContaining({ url: '/uploads/x.txt' }));
    });
  });

  describe('deleteFiles', () => {
    it('deletes only files owned by the requester', async () => {
      prisma.attachment.findMany.mockResolvedValue([
        { id: 'a1', url: '/uploads/x.txt' },
      ]);
      prisma.attachment.deleteMany.mockResolvedValue({ count: 1 });

      const res = await controller.deleteFiles(
        { ids: ['a1', 'not-mine'] },
        req,
      );

      expect(prisma.attachment.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['a1', 'not-mine'] }, uploaderId: 'user-1' },
      });
      expect(prisma.attachment.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['a1'] } },
      });
      expect(res).toEqual({ deleted: 1 });
    });

    it('returns deleted: 0 for an empty or missing ids array', async () => {
      expect(await controller.deleteFiles({ ids: [] }, req)).toEqual({
        deleted: 0,
      });
      expect(await controller.deleteFiles({} as any, req)).toEqual({
        deleted: 0,
      });
      expect(prisma.attachment.deleteMany).not.toHaveBeenCalled();
    });
  });
});

describe('UploadsController', () => {
  it('requires thread membership before serving a chat attachment to a non-owner', async () => {
    const prisma: any = {
      attachment: {
        findFirst: jest.fn().mockResolvedValue({
          url: '/uploads/chat.png',
          filename: 'chat.png',
          mimetype: 'image/png',
          uploaderId: 'owner',
        }),
      },
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      organization: { findFirst: jest.fn().mockResolvedValue(null) },
      chatMessage: { findFirst: jest.fn().mockResolvedValue({ id: 'm1' }) },
    };
    const controller = new UploadsController(prisma);
    const response: any = { setHeader: jest.fn(), sendFile: jest.fn() };

    await controller.readFile(
      'chat.png',
      {
        user: {
          id: 'member',
          organizationId: 'org-1',
          isSuperAdmin: false,
        },
      } as any,
      response,
    );

    expect(prisma.chatMessage.findFirst).toHaveBeenCalledWith({
      where: {
        contentJson: { path: ['fileUrl'], equals: '/uploads/chat.png' },
        thread: { members: { some: { userId: 'member' } } },
      },
      select: { id: true },
    });
  });
});
