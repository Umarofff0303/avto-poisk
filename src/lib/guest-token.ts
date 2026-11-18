import crypto from 'crypto';

const SECRET = process.env.AUTH_SECRET || 'avtopoisk-guest-token-secret-key-32chars';

/**
 * Signs an array of request IDs into a cryptographically secured guestToken
 */
export function signGuestToken(requestIds: string[]): string {
  const uniqueIds = Array.from(new Set(requestIds.filter(Boolean)));
  const payload = Buffer.from(JSON.stringify(uniqueIds)).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

/**
 * Extracts and verifies request IDs embedded inside guestToken
 */
export function parseGuestTokenIds(token: string | undefined | null): string[] {
  if (!token || typeof token !== 'string') return [];
  const parts = token.split('.');
  if (parts.length !== 2) return [];

  const [payload, signature] = parts;
  if (!payload || !signature) return [];

  try {
    const expectedSignature = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
    // Constant-time comparison to prevent timing attacks
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return [];
    }

    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Array.isArray(decoded) ? decoded : [];
  } catch {
    return [];
  }
}

/**
 * Checks whether the given guestToken authorizes access to the specified requestId
 */
export function verifyGuestToken(token: string | undefined | null, requestId: string): boolean {
  if (!token || !requestId) return false;
  const ids = parseGuestTokenIds(token);
  return ids.includes(requestId);
}

/**
 * Appends a newly created requestId to an existing guestToken (or creates a new token)
 */
export function appendGuestTokenId(existingToken: string | undefined | null, newRequestId: string): string {
  const currentIds = parseGuestTokenIds(existingToken);
  currentIds.push(newRequestId);
  return signGuestToken(currentIds);
}
