import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

const activeUser = {
  id: 'u1',
  email: 'user@example.com',
  passwordHash: 'hash',
  fullName: 'User',
  role: 'USER',
  status: 'ACTIVE',
  sessionVersion: 2,
  organizationId: 'o1',
  isSuperAdmin: false,
  organization: { name: 'Org', logoUrl: null, isActive: true },
};

describe('JwtStrategy', () => {
  it('rejects a token created before the current session version', async () => {
    const prisma: any = {
      user: { findUnique: jest.fn().mockResolvedValue(activeUser) },
    };
    const strategy = new JwtStrategy(prisma);

    await expect(strategy.validate({ sub: 'u1', sv: 1 })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('returns an active user for the current session version', async () => {
    const prisma: any = {
      user: { findUnique: jest.fn().mockResolvedValue(activeUser) },
    };
    const strategy = new JwtStrategy(prisma);

    const user = await strategy.validate({ sub: 'u1', sv: 2 });

    expect('sessionVersion' in user).toBe(false);
    expect(user.organization).toEqual({ name: 'Org', logoUrl: null });
  });
});
