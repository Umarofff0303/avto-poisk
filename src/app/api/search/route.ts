import { NextRequest, NextResponse } from 'next/server';
import { meiliClient, LISTINGS_INDEX_NAME, isMeiliSearchHealthy } from '@/lib/meilisearch';
import { prisma } from '@/lib/prisma';
import { normalizeSearchText } from '@/lib/transliteration';
import { getRedisClient } from '@/lib/redis';
import { getPartZoneCategoryAliases } from '@/lib/part-zones';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get('q') || '';
    const query = normalizeSearchText(rawQuery);
    const modelId = searchParams.get('modelId');
    const condition = searchParams.get('condition');
    const region = searchParams.get('region');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const currency = searchParams.get('currency') || 'UZS';
    const categoryAliases = getPartZoneCategoryAliases(searchParams.get('zone'));
    // Anti-scraping & DDoS pagination bounds: clamp limit (1..40) and offset (0..1000)
    const rawLimit = parseInt(searchParams.get('limit') || '20', 10);
    const limit = isNaN(rawLimit) ? 20 : Math.min(40, Math.max(1, rawLimit));
    const rawOffset = parseInt(searchParams.get('offset') || '0', 10);
    const offset = isNaN(rawOffset) ? 0 : Math.min(1000, Math.max(0, rawOffset));
    const autocompleteOnly = searchParams.get('autocomplete') === 'true';

    const meiliAvailable = await isMeiliSearchHealthy();

    if (meiliAvailable) {
      const index = meiliClient.index(LISTINGS_INDEX_NAME);

      // Build Meilisearch filter expression
      const filters: string[] = ["status = 'ACTIVE'"];

      if (modelId) {
        filters.push(`carModelIds = '${modelId}'`);
      }
      if (condition) {
        filters.push(`condition = '${condition}'`);
      }
      if (region) {
        filters.push(`region = '${region}'`);
      }
      if (categoryAliases.length > 0) {
        const categoryFilter = categoryAliases
          .map((category) => `category = '${category.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`)
          .join(' OR ');
        filters.push(`(${categoryFilter})`);
      }

      const priceField = currency === 'USD' ? 'priceUsd' : 'priceUzs';
      if (minPrice && !isNaN(parseFloat(minPrice))) {
        filters.push(`${priceField} >= ${parseFloat(minPrice)}`);
      }
      if (maxPrice && !isNaN(parseFloat(maxPrice))) {
        filters.push(`${priceField} <= ${parseFloat(maxPrice)}`);
      }

      try {
        const searchRes = await index.search(query, {
          filter: filters.length > 0 ? filters.join(' AND ') : undefined,
          limit,
          offset,
          attributesToHighlight: ['title', 'normalizedTitle', 'oemNumber'],
        });

        if (autocompleteOnly) {
          // Fast autocomplete payload (<30ms)
          const suggestions = searchRes.hits.map((hit: any) => ({
            id: hit.id,
            title: hit.title,
            priceUzs: hit.priceUzs,
            priceUsd: hit.priceUsd,
            carModels: hit.carModels || [],
            oemNumber: hit.oemNumber,
          }));
          return NextResponse.json({ suggestions, processingTimeMs: searchRes.processingTimeMs });
        }

        const totalHits = searchRes.estimatedTotalHits || searchRes.hits.length;

        // 5.6 Log unmatched searches for analytics & dictionary enrichment
        if (totalHits === 0 && rawQuery.trim() !== '') {
          const redis = getRedisClient();
          if (redis) {
            redis
              .lpush(
                'avtopoisk:unmatched_queries',
                JSON.stringify({ q: rawQuery.trim(), time: Date.now() })
              )
              .catch(() => {});
            redis.ltrim('avtopoisk:unmatched_queries', 0, 999).catch(() => {});
          }
        }

        return NextResponse.json({
          hits: searchRes.hits,
          total: totalHits,
          processingTimeMs: searchRes.processingTimeMs,
          source: 'meilisearch',
        });
      } catch (error) {
        if (categoryAliases.length === 0) throw error;
        console.warn('[Search API] Falling back to Prisma for a part-zone category filter.', error);
      }
    }

    // Database fallback (Prisma) when Meilisearch is offline in development
    const where: any = {
      status: 'ACTIVE',
    };

    if (query || rawQuery) {
      where.OR = [
        { title: { contains: rawQuery, mode: 'insensitive' } },
        { normalizedTitle: { contains: rawQuery, mode: 'insensitive' } },
        { title: { contains: query, mode: 'insensitive' } },
        { oemNumber: { contains: rawQuery, mode: 'insensitive' } },
        { description: { contains: rawQuery, mode: 'insensitive' } },
      ];
    }

    if (modelId) {
      where.compatibleModels = {
        some: { carModelId: modelId },
      };
    }

    if (condition) {
      where.condition = condition;
    }

    if (region) {
      where.seller = { region };
    }

    if (categoryAliases.length > 0) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: categoryAliases.map((category) => ({
            category: { contains: category, mode: 'insensitive' },
          })),
        },
      ];
    }

    const priceField = currency === 'USD' ? 'priceUsd' : 'priceUzs';
    if (minPrice || maxPrice) {
      where[priceField] = {};
      if (minPrice) where[priceField].gte = parseFloat(minPrice);
      if (maxPrice) where[priceField].lte = parseFloat(maxPrice);
    }

    const [total, listings] = await Promise.all([
      prisma.listing.count({ where }),
      prisma.listing.findMany({
        where,
        take: limit,
        skip: offset,
        include: {
          seller: { select: { id: true, name: true, region: true, phone: true } },
          compatibleModels: {
            include: {
              carModel: {
                select: { id: true, name: true, brand: { select: { name: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const formattedHits = listings.map((item) => ({
      id: item.id,
      title: item.title,
      normalizedTitle: item.normalizedTitle,
      oemNumber: item.oemNumber,
      category: item.category,
      condition: item.condition,
      priceUsd: Number(item.priceUsd),
      priceUzs: Number(item.priceUzs),
      currency: item.currency,
      images: item.images,
      status: item.status,
      region: item.seller.region,
      sellerId: item.sellerId,
      sellerName: item.seller.name,
      contactClicks: item.contactClicks,
      carBrands: Array.from(new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))),
      carModels: item.compatibleModels.map((cm) => cm.carModel.name),
      createdAt: item.createdAt.getTime(),
    }));

    if (autocompleteOnly) {
      return NextResponse.json({
        suggestions: formattedHits.map((hit) => ({
          id: hit.id,
          title: hit.title,
          priceUzs: hit.priceUzs,
          priceUsd: hit.priceUsd,
          carModels: hit.carModels,
          oemNumber: hit.oemNumber,
        })),
        source: 'database_fallback',
      });
    }

    return NextResponse.json({
      hits: formattedHits,
      total,
      source: 'database_fallback',
    });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json({ error: 'Qidiruvda xatolik yuz berdi' }, { status: 500 });
  }
}

