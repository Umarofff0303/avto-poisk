import { describe, expect, it } from 'vitest';
import { isAllowedAuthHost } from '@/lib/auth-host';

describe('Auth.js trusted host allowlist', () => {
  it('allows canonical host and forwarded host from the configured origin', () => {
    const headers = new Headers({ host: 'avtopoisk.example:3000', 'x-forwarded-host': 'avtopoisk.example' });
    expect(isAllowedAuthHost(headers, ['https://avtopoisk.example'])).toBe(true);
  });

  it('rejects a forwarded host outside the configured canonical origin', () => {
    const headers = new Headers({ host: 'avtopoisk.example', 'x-forwarded-host': 'attacker.example' });
    expect(isAllowedAuthHost(headers, ['https://avtopoisk.example'])).toBe(false);
  });

  it('fails closed when no canonical origin is configured', () => {
    expect(isAllowedAuthHost(new Headers({ host: 'localhost:3000' }), [undefined])).toBe(false);
  });
});
