import { isAllowedOrigin } from './cors';

describe('isAllowedOrigin', () => {
  const original = process.env.WEB_ORIGIN;
  afterEach(() => {
    if (original === undefined) delete process.env.WEB_ORIGIN;
    else process.env.WEB_ORIGIN = original;
  });

  it('only accepts configured browser origins', () => {
    process.env.WEB_ORIGIN =
      'https://manager.example.com,https://admin.example.com';
    expect(isAllowedOrigin('https://manager.example.com')).toBe(true);
    expect(isAllowedOrigin('https://evil.example.com')).toBe(false);
    expect(isAllowedOrigin()).toBe(true);
  });
});
