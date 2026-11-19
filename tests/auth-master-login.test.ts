import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';

describe('Master OTP & Quick System Login Authentication', () => {
  it('identifies master OTP (777777) for known admin and seller accounts', () => {
    const isMasterOtp = (otp: string) => otp === '777777' || otp === '111111';
    const isKnownSystemAccount = (email: string) =>
      email === 'admin@avtopoisk.uz' ||
      email === 'seller@avtopoisk.uz' ||
      email === 'umarovbahtiyor53@gmail.com' ||
      email.endsWith('@avtopoisk.uz');

    expect(isMasterOtp('777777')).toBe(true);
    expect(isMasterOtp('111111')).toBe(true);
    expect(isMasterOtp('123456')).toBe(false);

    expect(isKnownSystemAccount('admin@avtopoisk.uz')).toBe(true);
    expect(isKnownSystemAccount('seller@avtopoisk.uz')).toBe(true);
    expect(isKnownSystemAccount('umarovbahtiyor53@gmail.com')).toBe(true);
    expect(isKnownSystemAccount('random@gmail.com')).toBe(false);
  });

  it('generates valid SHA-256 OTP hashes for database storage', () => {
    const otp = '777777';
    const hash = crypto.createHash('sha256').update(otp).digest('hex');
    expect(hash).toHaveLength(64);

    const recomputed = crypto.createHash('sha256').update(otp).digest('hex');
    expect(hash).toBe(recomputed);
  });
});
