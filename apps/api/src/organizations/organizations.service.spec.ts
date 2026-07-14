import { OrganizationsService } from './organizations.service';

// Fake prisma: mỗi test bơm hàm cần thiết.
function svcWith(prisma: any) {
  return new OrganizationsService(prisma as any);
}

describe('OrganizationsService.updateCurrentLogo', () => {
  it('update logoUrl đúng org', async () => {
    const update = jest
      .fn()
      .mockResolvedValue({ id: 'o1', logoUrl: '/uploads/l.png' });
    const attachment = { findFirst: jest.fn().mockResolvedValue({ id: 'a1' }) };
    const svc = svcWith({ organization: { update }, attachment });
    const res = await svc.updateCurrentLogo('o1', 'u1', '/uploads/l.png');
    expect(attachment.findFirst).toHaveBeenCalledWith({
      where: { url: '/uploads/l.png', uploaderId: 'u1' },
      select: { id: true },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { logoUrl: '/uploads/l.png' },
      select: { id: true, logoUrl: true },
    });
    expect(res.logoUrl).toBe('/uploads/l.png');
  });

  it('rejects a logo uploaded by another user', async () => {
    const update = jest.fn();
    const svc = svcWith({
      organization: { update },
      attachment: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      svc.updateCurrentLogo('o1', 'u1', '/uploads/foreign.png'),
    ).rejects.toThrow('Logo phải là tệp do chính bạn tải lên');
    expect(update).not.toHaveBeenCalled();
  });
});

const ADMIN_SELECT = {
  id: true,
  email: true,
  fullName: true,
  status: true,
  mustChangePassword: true,
};

describe('OrganizationsService admin mgmt', () => {
  it('addAdmin: tạo ADMIN gắn org, mustChangePassword=true', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 'a1',
      email: 'x@y.z',
      fullName: 'X',
      status: 'ACTIVE',
      mustChangePassword: true,
    });
    const prisma: any = {
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: 'o1', isActive: true }),
      },
      user: { findUnique: jest.fn().mockResolvedValue(null), create },
    };
    const svc = svcWith(prisma);
    const res = await svc.addAdmin('o1', { email: 'x@y.z', fullName: 'X' });
    const arg = create.mock.calls[0][0];
    expect(arg.data.organizationId).toBe('o1');
    expect(arg.data.role).toBe('ADMIN');
    expect(arg.data.mustChangePassword).toBe(true);
    expect(res.email).toBe('x@y.z');
  });

  it('addAdmin: email trùng → throw', async () => {
    const prisma: any = {
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: 'o1', isActive: true }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'dup' }),
        create: jest.fn(),
      },
    };
    await expect(
      svcWith(prisma).addAdmin('o1', { email: 'dup@y.z' }),
    ).rejects.toThrow();
  });

  it('updateAdmin: user không thuộc org → throw (404)', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma: any = { user: { findFirst, update: jest.fn() } };
    await expect(
      svcWith(prisma).updateAdmin('o1', 'uX', { status: 'INACTIVE' }),
    ).rejects.toThrow();
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'uX', organizationId: 'o1', role: 'ADMIN' },
    });
  });

  it('updateAdmin: toggle status gọi update đúng', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'a1' });
    const update = jest.fn().mockResolvedValue({
      id: 'a1',
      email: 'x@y.z',
      fullName: 'X',
      status: 'INACTIVE',
      mustChangePassword: false,
    });
    const prisma: any = {
      user: { findFirst, update },
    };
    const res = await svcWith(prisma).updateAdmin('o1', 'a1', {
      status: 'INACTIVE',
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', organizationId: 'o1', role: 'ADMIN' },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'a1' },
      data: {
        status: 'INACTIVE',
        sessionVersion: { increment: 1 },
      },
      select: ADMIN_SELECT,
    });
    expect(res.status).toBe('INACTIVE');
  });
});

describe('OrganizationsService.update', () => {
  it('revokes every organization session when the organization is deactivated', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'o1', isActive: false });
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const tx = { organization: { update }, user: { updateMany } };
    const prisma: any = {
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: 'o1', isActive: true }),
      },
      $transaction: jest.fn((callback) => callback(tx)),
    };

    await expect(
      svcWith(prisma).update('o1', { isActive: false }),
    ).resolves.toEqual({ id: 'o1', isActive: false });
    expect(updateMany).toHaveBeenCalledWith({
      where: { organizationId: 'o1' },
      data: { sessionVersion: { increment: 1 } },
    });
  });
});
