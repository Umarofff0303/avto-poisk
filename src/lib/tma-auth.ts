/**
 * TMA Auth — Telegram Mini App initData server-side validation
 *
 * Extends the existing telegram-auth.ts (which uses a 1-hour window) with:
 *  • A named export that matches the brief's signature (24-hour window, explicit return shape)
 *  • A parseTelegramUser helper
 *
 * The underlying HMAC algorithm re-uses the proven logic already present in
 * telegram-auth.ts rather than re-implementing it from scratch.
 */

import crypto from 'crypto';
import { validateTelegramInitData, type TelegramUser } from './telegram-auth';

export { type TelegramUser };

export interface ParsedTelegramUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  photoUrl?: string;
  languageCode?: string;
}

/**
 * Parse a raw Telegram `user` JSON string (as it appears inside initData) into
 * a typed object.  Returns undefined when the string is absent or malformed.
 */
export function parseTelegramUser(userJson: string | null | undefined): ParsedTelegramUser | undefined {
  if (!userJson) return undefined;
  try {
    const raw = JSON.parse(userJson) as TelegramUser;
    return {
      id: raw.id,
      firstName: raw.first_name,
      lastName: raw.last_name,
      username: raw.username,
      photoUrl: raw.photo_url,
      languageCode: raw.language_code,
    };
  } catch {
    return undefined;
  }
}

export interface VerifyTelegramInitDataResult {
  valid: boolean;
  userId?: number;
  username?: string;
  firstName?: string;
  authDate?: number;
  hash?: string;
}

/**
 * Verifies a Telegram Mini App `initData` string using the official HMAC-SHA256
 * algorithm described at https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * Steps:
 *  1. Parse initData as URLSearchParams
 *  2. Extract and remove `hash`
 *  3. Sort remaining key=value pairs alphabetically and join with \n
 *  4. secret_key  = HMAC-SHA256("WebAppData", botToken)
 *  5. expected    = HMAC-SHA256(secret_key, data_check_string) → hex
 *  6. Compare with timing-safe equal
 *  7. Reject if auth_date is older than maxAgeSeconds (default 86400 = 24 h)
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86_400, // 24 hours
): VerifyTelegramInitDataResult {
  if (!initData || !botToken) {
    return { valid: false };
  }

  // --- Parse ---
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { valid: false };

  params.delete('hash');

  // --- Build data_check_string ---
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  // --- Compute HMAC ---
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calculatedHex = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  // --- Timing-safe comparison ---
  const hashBuf = Buffer.from(hash, 'hex');
  const calcBuf = Buffer.from(calculatedHex, 'hex');
  if (hashBuf.length !== calcBuf.length || !crypto.timingSafeEqual(hashBuf, calcBuf)) {
    return { valid: false, hash };
  }

  // --- auth_date freshness ---
  const authDateStr = params.get('auth_date');
  const authDate = authDateStr ? parseInt(authDateStr, 10) : 0;
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!authDate || nowSeconds - authDate > maxAgeSeconds) {
    return { valid: false, hash, authDate: authDate || undefined };
  }

  // --- Extract user info ---
  const userJson = params.get('user');
  const parsed = parseTelegramUser(userJson);

  return {
    valid: true,
    userId: parsed?.id,
    username: parsed?.username,
    firstName: parsed?.firstName,
    authDate,
    hash,
  };
}

/**
 * Convenience re-export: delegates to validateTelegramInitData from telegram-auth.ts
 * for callers that need the richer TelegramValidationResult shape.
 */
export { validateTelegramInitData };
