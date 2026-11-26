import { PrismaClient } from '@prisma/client';
import { UZBEKISTAN_MARKET_MODELS } from '../prisma/uzbekistan-market-models';

const prisma = new PrismaClient();

function slugify(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'model';
}

async function main() {
  let modelCount = 0;
  for (const brandData of UZBEKISTAN_MARKET_MODELS) {
    const brand = await prisma.carBrand.upsert({
      where: { slug: brandData.slug },
      update: { name: brandData.name },
      create: { name: brandData.name, slug: brandData.slug },
    });

    for (const name of brandData.models) {
      await prisma.carModel.upsert({
        where: { brandId_name: { brandId: brand.id, name } },
        update: {},
        create: { brandId: brand.id, name, slug: slugify(name), years: [], vinPrefixes: [] },
      });
      modelCount += 1;
    }
  }
  console.log(`Uzbekistan market catalog is ready (${UZBEKISTAN_MARKET_MODELS.length} brands, ${modelCount} idempotent model upserts).`);
}

main()
  .catch((error) => {
    console.error('Vehicle catalog seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
