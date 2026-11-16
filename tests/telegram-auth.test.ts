import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { validateTelegramInitData } from '@/lib/telegram-auth';

describe('Telegram Mini App HMAC-SHA256 Validation', () => {
  const botToken = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz';

  function createValidInitData(params: Record<string, string>, token = botToken): string {
    const urlParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      urlParams.append(key, value);
    }

    const sortedPairs: string[] = [];
    Array.from(urlParams.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([key, value]) => {
        sortedPairs.push(`${key}=${value}`);
      });

    const dataCheckString = sortedPairs.join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
    const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    urlParams.append('hash', hash);
    return urlParams.toString();
  }

  it('valid initData with fresh auth_date successfully verifies', () => {
    const now = Math.floor(Date.now() / 1000);
    const userPayload = JSON.stringify({
      id: 987654321,
      first_name: 'Baxtiyor',
      last_name: 'Umarov',
      username: 'baxtiyor_dev',
    });

    const initData = createValidInitData({
      query_id: 'AAHdF6IQAAAAAN0XohDhrP6_',
      user: userPayload,
      auth_date: now.toString(),
    });

    const result = validateTelegramInitData(initData, botToken);
    expect(result.isValid).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.user?.id).toBe(987654321);
    expect(result.user?.first_name).toBe('Baxtiyor');
    expect(result.user?.username).toBe('baxtiyor_dev');
  });

  it('rejects tampered query parameters with invalid HMAC', () => {
    const now = Math.floor(Date.now() / 1000);
    const validInitData = createValidInitData({
      query_id: 'sample_query',
      user: JSON.stringify({ id: 111, first_name: 'Original' }),
      auth_date: now.toString(),
    });

    // Attacker modifies the user id inside query string without recalculating hash
    const tamperedInitData = validInitData.replace('Original', 'Hacked');
    const result = validateTelegramInitData(tamperedInitData, botToken);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('Invalid HMAC signature');
  });

  it('rejects expired initData older than 1 hour', () => {
    const expiredTimestamp = Math.floor(Date.now() / 1000) - (3600 + 60); // 1 hour and 1 minute ago
    const initData = createValidInitData({
      query_id: 'expired_query',
      user: JSON.stringify({ id: 222, first_name: 'OldUser' }),
      auth_date: expiredTimestamp.toString(),
    });

    const result = validateTelegramInitData(initData, botToken);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('initData expired (older than 1 hour)');
  });

  it('rejects initData with missing hash parameter', () => {
    const now = Math.floor(Date.now() / 1000);
    const initDataWithoutHash = `query_id=test&auth_date=${now}`;
    const result = validateTelegramInitData(initDataWithoutHash, botToken);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('Missing hash');
  });

  it('handles big 64-bit Telegram user IDs correctly', () => {
    const bigTelegramId = 5555555555; // Beyond 32-bit integer limit
    const now = Math.floor(Date.now() / 1000);
    const initData = createValidInitData({
      user: JSON.stringify({ id: bigTelegramId, first_name: 'BigIdUser' }),
      auth_date: now.toString(),
    });

    const result = validateTelegramInitData(initData, botToken);
    expect(result.isValid).toBe(true);
    expect(result.user?.id).toBe(bigTelegramId);
    expect(BigInt(result.user?.id || 0).toString()).toBe('5555555555');
  });
});

