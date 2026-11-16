import crypto from 'crypto';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

export interface TelegramValidationResult {
  isValid: boolean;
  user?: TelegramUser;
  authDate?: number;
  error?: string;
}

/**
 * Validates Telegram Mini App initData query string per official Telegram specification:
 * 1. Parse params into key-value pairs
 * 2. Extract and remove 'hash'
 * 3. Sort remaining pairs alphabetically by key
 * 4. Build data_check_string = key1=value1\nkey2=value2...
 * 5. secret_key = HMAC_SHA256("WebAppData", bot_token)
 * 6. calculated_hash = HMAC_SHA256(secret_key, data_check_string)
 * 7. Validate hash with timingSafeEqual and verify auth_date freshness (<= 1 hour)
 */
export function validateTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 3600
): TelegramValidationResult {
  if (!initData || !botToken) {
    return { isValid: false, error: 'Missing initData or botToken' };
  }

  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get('hash');

  if (!hash) {
    return { isValid: false, error: 'Missing hash parameter' };
  }

  urlParams.delete('hash');

  // Sort keys alphabetically
  const sortedPairs: string[] = [];
  Array.from(urlParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([key, value]) => {
      sortedPairs.push(`${key}=${value}`);
    });

  const dataCheckString = sortedPairs.join('\n');

  // Compute secret key: HMAC-SHA256("WebAppData", botToken)
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();

  // Compute expected hash: HMAC-SHA256(secretKey, dataCheckString)
  const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  // Constant-time comparison to prevent timing attacks
  const hashBuffer = Buffer.from(hash, 'hex');
  const calculatedBuffer = Buffer.from(calculatedHash, 'hex');

  if (hashBuffer.length !== calculatedBuffer.length || !crypto.timingSafeEqual(hashBuffer, calculatedBuffer)) {
    return { isValid: false, error: 'Invalid HMAC signature' };
  }

  // Check auth_date freshness
  const authDateStr = urlParams.get('auth_date');
  const authDate = authDateStr ? parseInt(authDateStr, 10) : 0;
  const now = Math.floor(Date.now() / 1000);

  if (now - authDate > maxAgeSeconds) {
    return { isValid: false, error: 'initData expired (older than 1 hour)' };
  }

  // Parse user object
  const userJson = urlParams.get('user');
  let user: TelegramUser | undefined;
  if (userJson) {
    try {
      user = JSON.parse(userJson) as TelegramUser;
    } catch {
      return { isValid: false, error: 'Failed to parse user JSON' };
    }
  }

  return {
    isValid: true,
    user,
    authDate,
  };
}

