import { BadRequestException } from '@nestjs/common';

export function requiredString(
  value: unknown,
  field: string,
  maxLength = 255,
): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} là bắt buộc`);
  }
  const result = value.trim();
  if (!result) throw new BadRequestException(`${field} là bắt buộc`);
  if (result.length > maxLength) {
    throw new BadRequestException(
      `${field} không được vượt quá ${maxLength} ký tự`,
    );
  }
  return result;
}

export function requiredSecret(
  value: unknown,
  field: string,
  maxLength = 200,
): string {
  if (typeof value !== 'string' || !value.length) {
    throw new BadRequestException(`${field} là bắt buộc`);
  }
  if (value.length > maxLength) {
    throw new BadRequestException(
      `${field} không được vượt quá ${maxLength} ký tự`,
    );
  }
  return value;
}

export function optionalString(
  value: unknown,
  field: string,
  maxLength = 255,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string')
    throw new BadRequestException(`${field} không hợp lệ`);
  if (value.length > maxLength) {
    throw new BadRequestException(
      `${field} không được vượt quá ${maxLength} ký tự`,
    );
  }
  return value;
}

export function emailAddress(value: unknown, field = 'Email'): string {
  const email = requiredString(value, field, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestException(`${field} không hợp lệ`);
  }
  return email;
}

export function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new BadRequestException(`${field} không hợp lệ`);
  }
  return value as T;
}

export function optionalDate(
  value: unknown,
  field: string,
): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new BadRequestException(`${field} không hợp lệ`);
  }
  const result = new Date(value);
  if (Number.isNaN(result.getTime()))
    throw new BadRequestException(`${field} không hợp lệ`);
  return result;
}

export function uniqueStringArray(
  value: unknown,
  field: string,
  maxItems = 100,
): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== 'string' || !item.trim())
  ) {
    throw new BadRequestException(`${field} không hợp lệ`);
  }
  const result = [...new Set(value)];
  if (result.length > maxItems) {
    throw new BadRequestException(
      `${field} không được vượt quá ${maxItems} mục`,
    );
  }
  return result;
}

export function uploadPath(value: unknown, field: string): string | null {
  if (value === null || value === '') return null;
  const path = requiredString(value, field, 2048);
  if (!/^\/uploads\/[A-Za-z0-9._-]+$/.test(path)) {
    throw new BadRequestException(`${field} phải là file đã tải lên hệ thống`);
  }
  return path;
}
