const CYRILLIC_TO_LATIN_MAP: Record<string, string> = {
  // Uzbek specific Cyrillic
  ў: "o'",
  Ў: "O'",
  ғ: "g'",
  Ғ: "G'",
  қ: 'q',
  Қ: 'Q',
  ҳ: 'h',
  Ҳ: 'H',

  // Standard Cyrillic
  а: 'a',
  А: 'A',
  б: 'b',
  Б: 'B',
  в: 'v',
  В: 'V',
  г: 'g',
  Г: 'G',
  д: 'd',
  Д: 'D',
  е: 'e',
  Е: 'E',
  ё: 'yo',
  Ё: 'Yo',
  ж: 'j',
  Ж: 'J',
  з: 'z',
  З: 'Z',
  и: 'i',
  И: 'I',
  й: 'y',
  Й: 'Y',
  к: 'k',
  К: 'K',
  л: 'l',
  Л: 'L',
  м: 'm',
  М: 'M',
  н: 'n',
  Н: 'N',
  о: 'o',
  О: 'O',
  п: 'p',
  П: 'P',
  р: 'r',
  Р: 'R',
  с: 's',
  С: 'S',
  т: 't',
  Т: 'T',
  у: 'u',
  У: 'U',
  ф: 'f',
  Ф: 'F',
  х: 'x',
  Х: 'X',
  ц: 'ts',
  Ц: 'Ts',
  ч: 'ch',
  Ч: 'Ch',
  ш: 'sh',
  Ш: 'Sh',
  щ: 'sh',
  Щ: 'Sh',
  ъ: "'",
  Ъ: "'",
  ь: '',
  Ь: '',
  э: 'e',
  Э: 'E',
  ю: 'yu',
  Ю: 'Yu',
  я: 'ya',
  Я: 'Ya',
  ы: 'i',
  Ы: 'I',
};

/**
 * Normalizes Uzbek apostrophes:
 * Converts o‘, oʻ, o’, o` -> o' and g‘, gʻ, g’, g` -> g'
 */
export function normalizeApostrophes(text: string): string {
  if (!text) return '';
  return text
    .replace(/[oO][‘ʻ'’`]/g, (match) => (match[0] === 'O' ? "O'" : "o'"))
    .replace(/[gG][‘ʻ'’`]/g, (match) => (match[0] === 'G' ? "G'" : "g'"))
    .replace(/[‘ʻ’`]/g, "'");
}

/**
 * Transliterates Cyrillic text (Uzbek Cyrillic & Russian) into Uzbek Latin
 */
export function transliterateCyrillicToLatin(text: string): string {
  if (!text) return '';
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (CYRILLIC_TO_LATIN_MAP[char] !== undefined) {
      result += CYRILLIC_TO_LATIN_MAP[char];
    } else {
      result += char;
    }
  }
  return normalizeApostrophes(result);
}

/**
 * Normalizes search text by standardizing apostrophes, converting Cyrillic,
 * and generating a multi-script searchable string.
 */
export function normalizeSearchText(text: string): string {
  if (!text || typeof text !== 'string') return '';

  const clean = normalizeApostrophes(text.trim().toLowerCase());
  const latinTransliterated = transliterateCyrillicToLatin(clean).toLowerCase();

  // If text contained Cyrillic, combine original with transliterated
  if (/[а-яёўғқҳ]/i.test(clean)) {
    return `${clean} ${latinTransliterated}`.trim();
  }

  return clean;
}

/**
 * Builds rich composite search text containing original, Latin transliterated,
 * OEM numbers, and car models for Meilisearch index.
 */
export function buildSearchText(doc: {
  title: string;
  oemNumber?: string | null;
  description?: string | null;
  carBrands?: string[];
  carModels?: string[];
  category?: string | null;
}): string {
  const compactOem =
    doc.oemNumber && /[-/\s.]/.test(doc.oemNumber)
      ? doc.oemNumber.replace(/[-/\s.]+/g, '')
      : null;

  const parts = [
    doc.title,
    transliterateCyrillicToLatin(doc.title),
    doc.oemNumber,
    compactOem,
    doc.category,
    ...(doc.carBrands || []),
    ...(doc.carModels || []),
    doc.description,
  ].filter(Boolean);

  const combined = parts.join(' ');
  return normalizeSearchText(combined);
}
