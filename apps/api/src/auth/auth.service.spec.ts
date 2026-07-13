import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

// Fake prisma tối thiểu: chỉ cần user.findUnique. bcrypt thật (không mock).
function makeService(user: any) {
  const prisma: any = { user: { findUnique: async () => user } };
  const jwt: any = { sign: () => 'tok' };
  return new AuthService(prisma, jwt);
}

const pwHash = bcrypt.hashSync('pw', 10);

describe('AuthService.validateUser', () => {
  it('trả organization subset {name, logoUrl} và bỏ passwordHash', async () => {
    const svc = makeService({
      id: 'u1',
      email: 'a@b.c',
      passwordHash: pwHash,
      status: 'ACTIVE',
      role: 'ADMIN',
      organizationId: 'o1',
      isSuperAdmin: false,
      organization: {
        id: 'o1',
        name: 'Acme',
        logoUrl: '/uploads/x.png',
        isActive: true,
      },
    });
    const res = await svc.validateUser('a@b.c', 'pw');
    expect(res.organization).toEqual({
      name: 'Acme',
      logoUrl: '/uploads/x.png',
    });
    expect(res.passwordHash).toBeUndefined();
  });

  it('super-admin (không org) → organization = null', async () => {
    const svc = makeService({
      id: 's1',
      email: 's@b.c',
      passwordHash: pwHash,
      status: 'ACTIVE',
      role: 'ADMIN',
      organizationId: null,
      isSuperAdmin: true,
      organization: null,
    });
    const res = await svc.validateUser('s@b.c', 'pw');
    expect(res.organization).toBeNull();
  });

  it('công ty vô hiệu hoá → null', async () => {
    const svc = makeService({
      id: 'u2',
      email: 'c@b.c',
      passwordHash: pwHash,
      status: 'ACTIVE',
      role: 'ADMIN',
      organizationId: 'o2',
      isSuperAdmin: false,
      organization: { id: 'o2', name: 'Dead', logoUrl: null, isActive: false },
    });
    expect(await svc.validateUser('c@b.c', 'pw')).toBeNull();
  });
});
