import { assertStrongPassword, temporaryPassword } from './password';

describe('password policy', () => {
  it('rejects weak passwords and generates compliant temporary passwords', () => {
    expect(() => assertStrongPassword('123456')).toThrow();
    expect(() => assertStrongPassword('lowercase!')).toThrow();
    expect(() => assertStrongPassword('Uppercase')).toThrow();
    expect(() => assertStrongPassword('Abcdefg!')).not.toThrow();
    expect(() => assertStrongPassword(temporaryPassword())).not.toThrow();
  });
});
