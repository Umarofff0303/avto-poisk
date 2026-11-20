import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { buildCatalogSearchWhere } from '@/lib/catalog-search-query';
import { listingInclude } from '@/lib/listing-data';

export interface CatalogDatabaseSearchInput {
  query?: string;
  filters?: Prisma.ListingWhereInput;
  orderBy?: Prisma.ListingOrderByWithRelationInput | Prisma.ListingOrderByWithRelationInput[];
  take: number;
  skip?: number;
}

export function buildCatalogDatabaseWhere(
  query: string | undefined,
  filters: Prisma.ListingWhereInput = {},
): Prisma.ListingWhereInput {
  const base: Prisma.ListingWhereInput = { status: 'ACTIVE', ...filters };
  if (!query?.trim()) return base;
  const textWhere = buildCatalogSearchWhere(query);
  const textClauses = Array.isArray(textWhere.AND) ? textWhere.AND : [];
  const currentClauses = Array.isArray(base.AND) ? base.AND : [];
  return { ...base, AND: [...currentClauses, ...textClauses] };
}

/** Shared PostgreSQL search executor used by the Buyer route and Telegram callers. */
export async function queryCatalogDatabase(input: CatalogDatabaseSearchInput) {
  const where = buildCatalogDatabaseWhere(input.query, input.filters);
  const orderBy = input.orderBy ?? [{ createdAt: 'desc' }, { id: 'asc' }];
  const [total, records] = await Promise.all([
    prisma.listing.count({ where }),
    prisma.listing.findMany({
      where,
      include: listingInclude,
      orderBy,
      take: input.take,
      skip: input.skip ?? 0,
    }),
  ]);
  return { where, total, records };
}
