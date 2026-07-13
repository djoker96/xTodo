const TEST_SECRET = 'test-only-jwt-secret-at-least-32-characters';

export function getJwtSecret(): string {
  if (process.env.NODE_ENV === 'test' && !process.env.JWT_SECRET)
    return TEST_SECRET;
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters');
  }
  return secret;
}
