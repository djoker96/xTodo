import { assertStrongPassword, temporaryPassword } from './password';

describe('password policy', () => {
  it('rejects weak passwords and generates compliant temporary passwords', () => {
    expect(() => assertStrongPassword('123456')).toThrow();
    expect(() => assertStrongPassword('Long-but-no-number!')).toThrow();
    expect(() => assertStrongPassword(temporaryPassword())).not.toThrow();
  });
});
