import { WsException } from '@nestjs/websockets';
import { ChatGateway } from './chat.gateway';

const actor = {
  id: 'u1',
  role: 'USER',
  organizationId: 'o1',
  isSuperAdmin: false,
};

describe('ChatGateway session validation', () => {
  it('rejects a WebSocket handshake for a revoked session', async () => {
    const use = jest.fn();
    const jwtService = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'u1',
        sv: 1,
        exp: Math.floor(Date.now() / 1_000) + 60,
      }),
    };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          ...actor,
          status: 'ACTIVE',
          mustChangePassword: false,
          sessionVersion: 2,
          organization: { isActive: true },
        }),
      },
    };
    const gateway = new ChatGateway(
      {} as any,
      jwtService as any,
      prisma as any,
    );
    gateway.afterInit({ use } as any);
    const next = jest.fn();

    await use.mock.calls[0][0](
      {
        handshake: { headers: { cookie: 'auth_token=token' }, auth: {} },
        data: {},
        use: jest.fn(),
      },
      next,
    );

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Unauthorized' }),
    );
  });

  it('disconnects a socket whose token has expired', async () => {
    const gateway = new ChatGateway({} as any, {} as any, {} as any);
    const client: any = {
      data: {
        actor,
        sessionVersion: 3,
        expiresAt: Math.floor(Date.now() / 1_000) - 1,
      },
      disconnect: jest.fn(),
    };

    await expect(gateway['actor'](client)).rejects.toThrow(WsException);
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('does not query the database for every socket event', async () => {
    const prisma = { user: { findUnique: jest.fn() } };
    const gateway = new ChatGateway({} as any, {} as any, prisma as any);
    const client: any = {
      data: {
        actor,
        sessionVersion: 3,
        expiresAt: Math.floor(Date.now() / 1_000) + 60,
      },
      disconnect: jest.fn(),
    };

    await expect(gateway['actor'](client)).resolves.toEqual(actor);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('disconnects every socket of a revoked user', () => {
    const disconnectSockets = jest.fn();
    const server: any = {
      in: jest.fn().mockReturnValue({ disconnectSockets }),
    };
    const gateway = new ChatGateway({} as any, {} as any, {} as any);
    gateway.server = server;

    gateway.disconnectUser('u1');

    expect(server.in).toHaveBeenCalledWith('user_u1');
    expect(disconnectSockets).toHaveBeenCalledWith(true);
  });

  it('disconnects an organization and ejects a removed member from a thread', () => {
    const memberSocket: any = {
      data: { actor },
      disconnect: jest.fn(),
      leave: jest.fn(),
      emit: jest.fn(),
    };
    const otherSocket: any = {
      data: { actor: { ...actor, id: 'u2', organizationId: 'o2' } },
      disconnect: jest.fn(),
      leave: jest.fn(),
      emit: jest.fn(),
    };
    const gateway = new ChatGateway({} as any, {} as any, {} as any);
    gateway.server = {
      sockets: {
        sockets: new Map([
          ['a', memberSocket],
          ['b', otherSocket],
        ]),
      },
    } as any;

    gateway.disconnectOrganization('o1');
    gateway.evictUserFromThread('thread-1', 'u1');

    expect(memberSocket.disconnect).toHaveBeenCalledWith(true);
    expect(otherSocket.disconnect).not.toHaveBeenCalled();
    expect(memberSocket.leave).toHaveBeenCalledWith('thread-1');
    expect(memberSocket.emit).toHaveBeenCalledWith('threadAccessRevoked', {
      threadId: 'thread-1',
    });
    expect(otherSocket.leave).not.toHaveBeenCalled();
  });
});
