export interface ParsedOfferPrice {
  amount: number;
  currency: 'UZS' | 'USD';
}

/**
 * Parses user input price from Telegram bot text message.
 * Supported patterns:
 * - "250000", "250 000", "250,000", "250000 so'm", "250000 som", "250000 uzs"
 * - "20$", "$20", "20 usd", "20 dollar", "20.5$"
 */
export function parseOfferPrice(input: string): ParsedOfferPrice {
  if (!input || typeof input !== 'string') {
    throw new Error('Narx kiritilmadi. Masalan: 250000 yoki 20$');
  }

  const clean = input.trim().toLowerCase();
  if (!clean) {
    throw new Error('Narx kiritilmadi. Masalan: 250000 yoki 20$');
  }

  // Detect currency
  let currency: 'UZS' | 'USD' = 'UZS';
  if (clean.includes('$') || clean.includes('usd') || clean.includes('dollar')) {
    currency = 'USD';
  }

  // Strip currency words and non-numeric characters (keep digits, dots, commas)
  let numericPart = clean
    .replace(/(so['‘`]?m|som|uzs|dollar|\$|usd)/gi, '')
    .replace(/\s+/g, '')
    .trim();

  // Replace comma with dot for decimals (e.g., 25,5 -> 25.5)
  numericPart = numericPart.replace(/,/g, '.');

  const amount = parseFloat(numericPart);

  if (isNaN(amount) || amount <= 0 || !isFinite(amount)) {
    throw new Error(
      'Noto‘g‘ri narx formati. Iltimos, faqat raqam yoki valyuta bilan yozing (masalan: 250000 yoki 20$)'
    );
  }

  // If USD, round to 2 decimal places
  if (currency === 'USD') {
    return {
      amount: Math.round(amount * 100) / 100,
      currency: 'USD',
    };
  }

  // If UZS, round to integer
  return {
    amount: Math.round(amount),
    currency: 'UZS',
  };
}
