import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';

describe('Email OTP Security & Lockout Logic', () => {
  const email = 'user@example.com';
  const realOtp = '789123';
  const realOtpHash = crypto.createHash('sha256').update(realOtp).digest('hex');

  // Simulated in-memory database record
  let tokenRecord: {
    id: string;
    email: string;
    otpHash: string;
    attempts: number;
    expiresAt: Date;
  } | null = null;

  beforeEach(() => {
    tokenRecord = {
      id: 'token_1',
      email,
      otpHash: realOtpHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    };
  });

  async function simulateVerifyOtp(submittedOtp: string): Promise<{ success: boolean; error?: string }> {
    if (!tokenRecord) {
      return { success: false, error: 'Noto‘g‘ri yoki muddati o‘tgan tasdiqlash kodi' };
    }

    if (tokenRecord.expiresAt < new Date()) {
      tokenRecord = null;
      return { success: false, error: 'Noto‘g‘ri yoki muddati o‘tgan tasdiqlash kodi' };
    }

    if (tokenRecord.attempts >= 5) {
      tokenRecord = null;
      return { success: false, error: 'Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.' };
    }

    const submittedHash = crypto.createHash('sha256').update(submittedOtp).digest('hex');
    if (submittedHash !== tokenRecord.otpHash) {
      tokenRecord.attempts += 1;
      if (tokenRecord.attempts >= 5) {
        tokenRecord = null;
        return { success: false, error: 'Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.' };
      }
      return { success: false, error: 'Noto‘g‘ri tasdiqlash kodi' };
    }

    // Success: token is consumed
    tokenRecord = null;
    return { success: true };
  }

  it('successfully verifies valid OTP code', async () => {
    const res = await simulateVerifyOtp('789123');
    expect(res.success).toBe(true);
    expect(tokenRecord).toBeNull(); // Token consumed
  });

  it('rejects wrong OTP and tracks attempts', async () => {
    const res = await simulateVerifyOtp('000000');
    expect(res.success).toBe(false);
    expect(res.error).toBe('Noto‘g‘ri tasdiqlash kodi');
    expect(tokenRecord?.attempts).toBe(1);
  });

  it('locks out and deletes token on the 5th failed attempt', async () => {
    // Attempts 1 to 4
    for (let i = 1; i <= 4; i++) {
      const res = await simulateVerifyOtp(`11111${i}`);
      expect(res.success).toBe(false);
      expect(res.error).toBe('Noto‘g‘ri tasdiqlash kodi');
      expect(tokenRecord?.attempts).toBe(i);
    }

    // 5th attempt -> lockout
    const fifth = await simulateVerifyOtp('999999');
    expect(fifth.success).toBe(false);
    expect(fifth.error).toContain('Urinishlar soni oshib ketdi');
    expect(tokenRecord).toBeNull(); // Cleaned up from database
  });

  it('rejects expired OTP token', async () => {
    tokenRecord!.expiresAt = new Date(Date.now() - 1000); // Expired
    const res = await simulateVerifyOtp(realOtp);
    expect(res.success).toBe(false);
    expect(res.error).toContain('muddati o‘tgan');
  });
});
