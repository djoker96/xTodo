import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';

export function assertStrongPassword(password: string): void {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !/[A-Z]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new BadRequestException(
      'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa và ký tự đặc biệt (tối đa 72 byte)',
    );
  }
}

export function temporaryPassword(): string {
  return `Tmp-${randomBytes(12).toString('base64url')}-Aa1!`;
}
