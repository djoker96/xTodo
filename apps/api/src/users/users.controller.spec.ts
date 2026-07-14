import { UsersController } from './users.controller';

describe('UsersController password rotation', () => {
  it('replaces the cookie with a token from the incremented session version', async () => {
    const usersService = {
      changePassword: jest
        .fn()
        .mockResolvedValue({ success: true, sessionVersion: 8 }),
    };
    const authService = {
      login: jest.fn().mockResolvedValue({
        access_token: 'fresh-token',
        user: { id: 'u1', mustChangePassword: false },
      }),
    };
    const chatGateway = { disconnectUser: jest.fn() };
    const controller = new UsersController(
      usersService as any,
      authService as any,
      chatGateway as any,
    );
    const response = { cookie: jest.fn() };
    const request = {
      user: {
        id: 'u1',
        email: 'user@example.com',
        role: 'USER',
        organizationId: 'o1',
        isSuperAdmin: false,
        mustChangePassword: true,
      },
    };

    const result = await controller.updateMyPassword(
      { oldPassword: 'old-password', newPassword: 'new-password' },
      request,
      response as any,
    );

    expect(authService.login).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'u1',
        mustChangePassword: false,
        sessionVersion: 8,
      }),
    );
    expect(response.cookie).toHaveBeenCalledWith(
      'auth_token',
      'fresh-token',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax' }),
    );
    expect(chatGateway.disconnectUser).toHaveBeenCalledWith('u1');
    expect(result).toEqual({
      success: true,
      user: { id: 'u1', mustChangePassword: false },
    });
  });
});
