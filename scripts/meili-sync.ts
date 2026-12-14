import { prisma } from '../src/lib/prisma';
import {
  meiliClient,
  LISTINGS_INDEX_NAME,
  setupMeiliSearchIndex,
  isMeiliSearchHealthy,
  type ListingSearchDoc,
} from '../src/lib/meilisearch';
import { buildSearchText } from '../src/lib/transliteration';

async function syncMeiliSearch() {
  console.log('🔍 Meilisearch server holati tekshirilmoqda...');
  const isHealthy = await isMeiliSearchHealthy();
  if (!isHealthy) {
    console.error('❌ Meilisearch serveriga ulanib bo‘lmadi! Docker konteyner ishlayotganini tekshiring: npm run db:up');
    process.exit(1);
  }

  console.log('⚙️ Meilisearch indeksi sozlamalari yangilanmoqda (idempotent setup)...');
  await setupMeiliSearchIndex();

  const index = meiliClient.index(LISTINGS_INDEX_NAME);

  const totalActive = await prisma.listing.count({
    where: { status: 'ACTIVE' },
  });

  console.log(`📦 Jami faol e’lonlar soni: ${totalActive} ta. Sinxronizatsiya boshlanmoqda...`);

  const BATCH_SIZE = 500;
  let syncedCount = 0;

  for (let offset = 0; offset < totalActive; offset += BATCH_SIZE) {
    const items = await prisma.listing.findMany({
      where: { status: 'ACTIVE' },
      take: BATCH_SIZE,
      skip: offset,
      include: {
        seller: { select: { id: true, name: true, region: true } },
        compatibleModels: {
          include: {
            carModel: {
              select: { id: true, name: true, brand: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (items.length === 0) break;

    const docs: ListingSearchDoc[] = items.map((item) => {
      const carBrands = Array.from(
        new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))
      );
      const carModels = item.compatibleModels.map((cm) => cm.carModel.name);
      const carModelIds = item.compatibleModels.map((cm) => cm.carModelId);

      return {
        id: item.id,
        title: item.title,
        normalizedTitle: item.normalizedTitle,
        searchText: buildSearchText({
          title: item.title,
          oemNumber: item.oemNumber,
          description: item.description,
          carBrands,
          carModels,
          category: item.category,
        }),
        description: item.description,
        oemNumber: item.oemNumber,
        category: item.category,
        condition: item.condition,
        origin: item.origin,
        priceUsd: Number(item.priceUsd),
        priceUzs: Number(item.priceUzs),
        currency: item.currency,
        images: item.images,
        status: item.status,
        region: item.seller.region,
        sellerId: item.sellerId,
        sellerName: item.seller.name,
        carBrands,
        carModels,
        carModelIds,
        createdAt: item.createdAt.getTime(),
      };
    });

    await index.addDocuments(docs, { primaryKey: 'id' });
    syncedCount += docs.length;
    console.log(`➡️ ${syncedCount}/${totalActive} ta e’lon Meilisearch indeksiga yuborildi...`);
  }

  console.log(`\n======================================================`);
  console.log(`✅ Sinxronizatsiya muvaffaqiyatli yakunlandi!`);
  console.log(`🎉 Jami ${syncedCount} ta e’lon Meilisearch indeksiga joylandi.`);
  console.log(`======================================================\n`);
}

syncMeiliSearch()
  .catch((err) => {
    console.error('Meilisearch sinxronizatsiyasida xatolik:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
