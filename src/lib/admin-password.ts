import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const HASH_PATTERN = /^scrypt\.([a-f\d]{32})\.([a-f\d]{128})$/i;

export function getAdminCredentialVersion(email: string | undefined, hash: string | undefined): string | null {
  if (!email || !hash || !HASH_PATTERN.test(hash)) return null;
  return crypto.createHash('sha256').update(`${email.trim().toLowerCase()}:${hash}`).digest('hex');
}

export async function verifyAdminPassword(password: string, encodedHash: string | undefined): Promise<boolean> {
  if (!encodedHash || password.length < 1 || password.length > 256) return false;
  const match = HASH_PATTERN.exec(encodedHash);
  if (!match) return false;
  const [, salt, expectedHex] = match;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = await scryptAsync(password, salt, expected.length) as Buffer;
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export async function hashAdminPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const actual = await scryptAsync(password, salt, 64) as Buffer;
  return `scrypt.${salt}.${actual.toString('hex')}`;
}
