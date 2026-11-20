import { Prisma } from '@prisma/client';
import { normalizeSearchText } from '@/lib/transliteration';

/**
 * Build a shared Prisma search predicate for catalog, bot and map fallback reads.
 * Each query word must match at least one indexed product field; Cyrillic words
 * also match their normalized Latin spelling.
 */
export function buildCatalogSearchWhere(query: string): Prisma.ListingWhereInput {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return {};

  return {
    AND: terms.map((term) => {
      const variants = Array.from(new Set(normalizeSearchText(term).toLowerCase().split(/\s+/).filter(Boolean)));
      return {
        OR: variants.flatMap((value) => [
          { title: { contains: value, mode: 'insensitive' as const } },
          { normalizedTitle: { contains: value, mode: 'insensitive' as const } },
          { oemNumber: { contains: value, mode: 'insensitive' as const } },
          { category: { contains: value, mode: 'insensitive' as const } },
          { description: { contains: value, mode: 'insensitive' as const } },
          { compatibleModels: { some: { carModel: { name: { contains: value, mode: 'insensitive' as const } } } } },
          { compatibleModels: { some: { carModel: { brand: { name: { contains: value, mode: 'insensitive' as const } } } } } },
        ]),
      };
    }),
  };
}
