import { Prisma } from '@prisma/client';
import { expandSearchTermVariants } from '@/lib/search-synonyms';

/**
 * Build a shared Prisma search predicate for catalog, bot and map fallback reads.
 * Each query word must match at least one indexed product field; Cyrillic words
 * expand into Latin transliterations, Uzbek auto-parts synonyms, and separator-free OEMs.
 */
export function buildCatalogSearchWhere(query: string): Prisma.ListingWhereInput {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return {};

  return {
    AND: terms.map((term) => {
      const variants = expandSearchTermVariants(term);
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
