import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';

export function assertStrongPassword(password: string): void {
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new BadRequestException(
      'Mật khẩu phải dài 12–72 byte, gồm chữ hoa, chữ thường, số và ký tự đặc biệt',
    );
  }
}

export function temporaryPassword(): string {
  return `Tmp-${randomBytes(12).toString('base64url')}-Aa1!`;
}
