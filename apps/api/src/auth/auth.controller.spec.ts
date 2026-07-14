import { AuthController } from './auth.controller';

describe('AuthController.logout', () => {
  it('revokes the supplied session, disconnects its sockets, and clears the cookie', async () => {
    const authService = {
      revokeSessionForToken: jest.fn().mockResolvedValue('u1'),
    };
    const chatGateway = { disconnectUser: jest.fn() };
    const controller = new AuthController(
      authService as any,
      chatGateway as any,
    );
    const response = { clearCookie: jest.fn() } as any;

    await expect(
      controller.logout(
        { cookies: { auth_token: 'token' }, headers: {} } as any,
        response,
      ),
    ).resolves.toEqual({ message: 'Logged out successfully' });

    expect(authService.revokeSessionForToken).toHaveBeenCalledWith('token');
    expect(chatGateway.disconnectUser).toHaveBeenCalledWith('u1');
    expect(response.clearCookie).toHaveBeenCalledWith('auth_token');
  });

  it('clears invalid cookies without disconnecting a newer session', async () => {
    const authService = {
      revokeSessionForToken: jest.fn().mockResolvedValue(null),
    };
    const chatGateway = { disconnectUser: jest.fn() };
    const controller = new AuthController(
      authService as any,
      chatGateway as any,
    );
    const response = { clearCookie: jest.fn() } as any;

    await controller.logout(
      { cookies: {}, headers: { authorization: 'Bearer stale-token' } } as any,
      response,
    );

    expect(authService.revokeSessionForToken).toHaveBeenCalledWith(
      'stale-token',
    );
    expect(chatGateway.disconnectUser).not.toHaveBeenCalled();
    expect(response.clearCookie).toHaveBeenCalledWith('auth_token');
  });
});
