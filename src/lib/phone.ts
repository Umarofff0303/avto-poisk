/**
 * Normalizes Uzbekistan & international phone numbers to canonical +E.164-like digits
 * so recovery verification matches regardless of spaces, dashes, or +998 prefix formatting.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, '');
  if (!digits) return null;

  // 9-digit local Uzbekistan mobile format (e.g. 901234567 -> +998901234567)
  if (digits.length === 9 && /^(9\d|88|77|55|50|33|71)\d{7}$/.test(digits)) {
    return `+998${digits}`;
  }

  // 12-digit Uzbekistan format (e.g. 998901234567 -> +998901234567)
  if (digits.length === 12 && digits.startsWith('998')) {
    return `+${digits}`;
  }

  if (digits.length >= 9 && digits.length <= 15) {
    return `+${digits}`;
  }

  return null;
}

/** Checks if two phone inputs refer to the same normalized phone number. */
export function phonesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = normalizePhone(a);
  const normB = normalizePhone(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  // Match Uzbek 9-digit local suffix only when both numbers are Uzbekistan (+998...)
  if (normA.startsWith('+998') && normB.startsWith('+998')) {
    return normA.slice(-9) === normB.slice(-9);
  }
  return false;
}
