const DEV_ORIGINS = ['http://localhost:6001', 'http://127.0.0.1:6001'];

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  const configured = process.env.WEB_ORIGIN?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const allowed = configured?.length
    ? configured
    : process.env.NODE_ENV === 'production'
      ? []
      : DEV_ORIGINS;
  return allowed.includes(origin);
}
