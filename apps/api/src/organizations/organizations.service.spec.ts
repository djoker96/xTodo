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
    const svc = svcWith({ organization: { update } });
    const res = await svc.updateCurrentLogo('o1', '/uploads/l.png');
    expect(update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { logoUrl: '/uploads/l.png' },
      select: { id: true, logoUrl: true },
    });
    expect(res.logoUrl).toBe('/uploads/l.png');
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
      data: { status: 'INACTIVE' },
      select: ADMIN_SELECT,
    });
    expect(res.status).toBe('INACTIVE');
  });
});
