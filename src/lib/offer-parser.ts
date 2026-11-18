export interface ParsedOfferPrice {
  amount: number;
  currency: 'UZS' | 'USD';
  comment?: string | null;
}

/**
 * Parses user input price and optional comment from Telegram bot text/caption message.
 * Supported patterns:
 * - "250000", "250 000", "250000 so'm", "250000 som", "250000 uzs"
 * - "20$", "$20", "20 usd", "20 dollar", "25.5$"
 * - "250000 so'm, original yangi 6 oy kafolat" -> parses amount & sets comment
 * - "25$ - Yangi qutida" -> parses amount & sets comment
 */
export function parseOfferPrice(input: string): ParsedOfferPrice {
  if (!input || typeof input !== 'string') {
    throw new Error('Narx kiritilmadi. Masalan: 250000 yoki 20$');
  }

  const raw = input.trim();
  if (!raw) {
    throw new Error('Narx kiritilmadi. Masalan: 250000 yoki 20$');
  }

  // Look for currency indicators and numeric price pattern
  // Matches price at the start, followed by optional separator and comment
  const priceRegex = /^(\$?\s*[\d\s]+(?:[.,]\d+)?\s*(?:\$|usd|dollar|so['‘`]?m|som|uzs)?)(?:[,\-:\n\s]+(.*))?$/i;
  const match = raw.match(priceRegex);

  let priceChunk = raw;
  let commentChunk: string | null = null;

  if (match) {
    priceChunk = match[1].trim();
    if (match[2] && match[2].trim()) {
      commentChunk = match[2].trim().replace(/^[,:;\-\s]+/, '').trim() || null;
    }
  }

  const clean = priceChunk.toLowerCase();
  let currency: 'UZS' | 'USD' = 'UZS';
  if (clean.includes('$') || clean.includes('usd') || clean.includes('dollar')) {
    currency = 'USD';
  }

  let numericPart = clean
    .replace(/(so['‘`]?m|som|uzs|dollar|\$|usd)/gi, '')
    .replace(/\s+/g, '')
    .trim();

  numericPart = numericPart.replace(/,/g, '.');

  const amount = parseFloat(numericPart);

  if (isNaN(amount) || amount <= 0 || !isFinite(amount)) {
    throw new Error(
      'Noto‘g‘ri narx formati. Iltimos, faqat raqam yoki valyuta bilan yozing (masalan: 250000 yoki 20$)'
    );
  }

  const roundedAmount =
    currency === 'USD'
      ? Math.round(amount * 100) / 100
      : Math.round(amount);

  return {
    amount: roundedAmount,
    currency,
    ...(commentChunk ? { comment: commentChunk } : {}),
  };
}
