import { PrismaClient, Role, ChargeMode, Condition, ListingStatus } from '@prisma/client';
import { UZBEKISTAN_MARKET_MODELS } from './uzbekistan-market-models';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding AvtoPoisk database...');

  // 1. Upsert SystemConfig singleton
  const config = await prisma.systemConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      freeListingLimit: 20,
      chargeMode: ChargeMode.FREE,
      fixedFeeAmount: 5000.0,
      percentageRate: 2.0,
      usdToUzsRate: 12800.0,
      adminCardNumber: '8600 1234 5678 9012',
      adminCardName: 'AvtoPoisk Admin (Humo/Uzcard)',
      supportTelegram: '@avtopoisk_admin',
    },
  });
  console.log('SystemConfig seeded:', config.id);

  // 2. Upsert Default Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'admin@avtopoisk.uz' },
    update: { role: Role.ADMIN },
    create: {
      email: 'admin@avtopoisk.uz',
      name: 'Super Admin',
      role: Role.ADMIN,
      phone: '+998901234567',
      region: 'Toshkent shahar',
      walletBalance: 1000000.0,
    },
  });
  console.log('Super Admin user seeded:', admin.email);

  // 3. Upsert Sample Seller
  const seller = await prisma.user.upsert({
    where: { email: 'seller@avtopoisk.uz' },
    update: { role: Role.SELLER },
    create: {
      email: 'seller@avtopoisk.uz',
      name: 'Sergeli Auto Seller',
      role: Role.SELLER,
      phone: '+998909876543',
      region: 'Toshkent shahar (Sergeli)',
      specializationBrands: ['Chevrolet', 'Daewoo'],
      walletBalance: 500000.0,
    },
  });
  console.log('Sample seller seeded:', seller.email);

  // 4. Car Catalog for Uzbekistan
  const catalog = [
    {
      name: 'Chevrolet',
      slug: 'chevrolet',
      models: [
        { name: 'Cobalt', slug: 'cobalt', years: [2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024], vinPrefixes: ['KL1SF', 'XWB'] },
        { name: 'Gentra', slug: 'gentra', years: [2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024], vinPrefixes: ['KL1JF', 'XWB'] },
        { name: 'Nexia 3', slug: 'nexia-3', years: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023], vinPrefixes: ['KL1TA', 'XWB'] },
        { name: 'Spark', slug: 'spark', years: [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022], vinPrefixes: ['KL1MB', 'XWB'] },
        { name: 'Tracker', slug: 'tracker', years: [2019, 2020, 2021, 2022, 2023, 2024], vinPrefixes: ['KL17A', 'XWB'] },
        { name: 'Onix', slug: 'onix', years: [2022, 2023, 2024], vinPrefixes: ['KL18A', 'XWB'] },
        { name: 'Malibu 2', slug: 'malibu-2', years: [2017, 2018, 2019, 2020, 2021, 2022, 2023], vinPrefixes: ['1G1ZE'] },
        { name: 'Captiva', slug: 'captiva', years: [2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018], vinPrefixes: ['KL1CD'] },
        { name: 'Damas', slug: 'damas', years: [1996, 2000, 2005, 2010, 2015, 2020, 2023, 2024], vinPrefixes: ['XWB'] },
        { name: 'Labo', slug: 'labo', years: [2015, 2018, 2020, 2023, 2024], vinPrefixes: ['XWB'] },
      ],
    },
    {
      name: 'Daewoo',
      slug: 'daewoo',
      models: [
        { name: 'Nexia 1', slug: 'nexia-1', years: [1996, 1997, 1998, 1999, 2000, 2005, 2008], vinPrefixes: ['XWB'] },
        { name: 'Nexia 2', slug: 'nexia-2', years: [2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016], vinPrefixes: ['XWB'] },
        { name: 'Matiz', slug: 'matiz', years: [2001, 2005, 2010, 2015, 2018], vinPrefixes: ['XWB'] },
      ],
    },
    {
      name: 'Hyundai',
      slug: 'hyundai',
      models: [
        { name: 'Elantra', slug: 'elantra', years: [2016, 2018, 2020, 2022, 2024], vinPrefixes: ['KMH'] },
        { name: 'Sonata', slug: 'sonata', years: [2015, 2018, 2020, 2022, 2024], vinPrefixes: ['KMH'] },
        { name: 'Tucson', slug: 'tucson', years: [2016, 2018, 2020, 2022, 2024], vinPrefixes: ['KMH'] },
        { name: 'Santa Fe', slug: 'santa-fe', years: [2015, 2018, 2021, 2024], vinPrefixes: ['KMH'] },
      ],
    },
    {
      name: 'Kia',
      slug: 'kia',
      models: [
        { name: 'K5', slug: 'k5', years: [2020, 2021, 2022, 2023, 2024], vinPrefixes: ['KN3'] },
        { name: 'Seltos', slug: 'seltos', years: [2020, 2021, 2022, 2023, 2024], vinPrefixes: ['KN3'] },
        { name: 'Sportage', slug: 'sportage', years: [2016, 2019, 2022, 2024], vinPrefixes: ['KN3'] },
      ],
    },
    {
      name: 'BYD',
      slug: 'byd',
      models: [
        { name: 'Song Plus', slug: 'song-plus', years: [2022, 2023, 2024], vinPrefixes: ['LGX'] },
        { name: 'Chazor', slug: 'chazor', years: [2022, 2023, 2024], vinPrefixes: ['LGX'] },
        { name: 'Han', slug: 'han', years: [2021, 2022, 2023, 2024], vinPrefixes: ['LGX'] },
      ],
    },
  ];

  const marketCatalog = UZBEKISTAN_MARKET_MODELS.map((brand) => ({
    name: brand.name,
    slug: brand.slug,
    models: brand.models.map((name) => ({
      name,
      slug: name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'model',
      years: [] as number[],
      vinPrefixes: [] as string[],
    })),
  }));

  for (const b of catalog) {
    const brand = await prisma.carBrand.upsert({
      where: { slug: b.slug },
      update: { name: b.name },
      create: { name: b.name, slug: b.slug },
    });

    for (const m of b.models) {
      await prisma.carModel.upsert({
        where: { brandId_name: { brandId: brand.id, name: m.name } },
        update: { years: m.years, vinPrefixes: m.vinPrefixes, slug: m.slug },
        create: {
          brandId: brand.id,
          name: m.name,
          slug: m.slug,
          years: m.years,
          vinPrefixes: m.vinPrefixes,
        },
      });
    }
  }

  // Add a broad, idempotent market catalog without replacing verified years or VIN prefixes.
  for (const b of marketCatalog) {
    const brand = await prisma.carBrand.upsert({
      where: { slug: b.slug },
      update: { name: b.name },
      create: { name: b.name, slug: b.slug },
    });
    for (const m of b.models) {
      await prisma.carModel.upsert({
        where: { brandId_name: { brandId: brand.id, name: m.name } },
        update: {},
        create: { brandId: brand.id, name: m.name, slug: m.slug, years: m.years, vinPrefixes: m.vinPrefixes },
      });
    }
  }
  const andijanSeller = await prisma.user.upsert({
    where: { email: 'seller.andijan@avtopoisk.uz' },
    update: {
      role: Role.SELLER,
      storeName: 'Andijon Avto Qismlar',
      marketName: 'Andijon avtobozori',
      marketAddress: 'Andijon shahri avtobozori',
      region: 'Andijon viloyati',
      specializationBrands: ['Chevrolet', 'Daewoo'],
    },
    create: {
      email: 'seller.andijan@avtopoisk.uz',
      name: 'Andijon Avto Qismlar',
      role: Role.SELLER,
      phone: '+998901112233',
      storeName: 'Andijon Avto Qismlar',
      marketName: 'Andijon avtobozori',
      marketAddress: 'Andijon shahri avtobozori',
      region: 'Andijon viloyati',
      specializationBrands: ['Chevrolet', 'Daewoo'],
    },
  });
  const cobalt = await prisma.carModel.findFirstOrThrow({
    where: { slug: 'cobalt', brand: { slug: 'chevrolet' } },
    select: { id: true },
  });
  const lacetti = await prisma.carModel.findFirstOrThrow({
    where: { slug: 'gentra', brand: { slug: 'chevrolet' } },
    select: { id: true },
  });
  const demoListings = [
    {
      id: 'demo-andijan-cobalt-headlight-v1', sellerId: andijanSeller.id, carModelId: cobalt.id,
      title: 'Cobalt fara chap (demo)', normalizedTitle: 'cobalt fara chap demo', oemNumber: '94788159',
      category: 'Faralar va Elektr', description: 'Demo e’lon: Andijon do‘konidagi chap fara namunasi.',
      priceUsd: 58, priceUzs: 740000, image: '/images/parts/cobalt-headlight.svg',
    },
    {
      id: 'demo-sergeli-cobalt-brake-v1', sellerId: seller.id, carModelId: cobalt.id,
      title: 'Cobalt old tormoz kolodkasi (demo)', normalizedTitle: 'cobalt tormoz kolodka demo',
      category: 'Tormoz tizimi', description: 'Demo e’lon: Cobalt uchun old kolodka namunasi.',
      priceUsd: 24, priceUzs: 310000, image: '/images/parts/brake-pads.svg',
    },
    {
      id: 'demo-sergeli-lacetti-suspension-v1', sellerId: seller.id, carModelId: lacetti.id,
      title: 'Gentra / Lacetti old amortizator (demo)', normalizedTitle: 'gentra lacetti amortizator demo',
      category: 'Xodovoy / Podveska', description: 'Demo e’lon: Gentra va Lacetti uchun old amortizator namunasi.',
      priceUsd: 42, priceUzs: 540000, image: '/images/parts/suspension.svg',
    },
  ];
  const demoModelNames = ['Cobalt', 'Gentra', 'Nexia 3', 'Spark', 'Tracker', 'Onix', 'Malibu 2', 'Captiva', 'Damas'];
  const demoModels = await prisma.carModel.findMany({
    where: { brand: { slug: 'chevrolet' }, name: { in: demoModelNames } },
    select: { id: true, name: true, slug: true },
  });
  const modelByName = new Map(demoModels.map(model => [model.name, model]));
  if (demoModels.length !== demoModelNames.length) throw new Error('Demo e’lonlar uchun Chevrolet modellari katalogda topilmadi.');

  const demoPartTemplates = [
    { slug: 'engine-spark-plug', title: 'uchqun shamlar to‘plami', oemBase: 25186680, category: 'Dvigatel va Motor', priceUsd: 18, image: '/images/parts/engine.svg', note: 'Dvigatel uchun demo namuna.' },
    { slug: 'front-bumper', title: 'old bamper', oemBase: 95188210, category: 'Kuzov va Bamper', priceUsd: 75, image: '/images/parts/body.svg', note: 'Kuzov uchun demo namuna.' },
    { slug: 'alloy-wheel', title: 'yengil qotishmali disk', oemBase: 95912210, category: 'Balon va Diskalar', priceUsd: 89, image: '/images/parts/wheel.svg', note: 'G‘ildirak uchun demo namuna.' },
    { slug: 'headlight', title: 'chap fara', oemBase: 94788159, category: 'Faralar va Elektr', priceUsd: 58, image: '/images/parts/cobalt-headlight.svg', note: 'Yoritish tizimi uchun demo namuna.' },
    { slug: 'brake-pads', title: 'old tormoz kolodkasi', oemBase: 96300001, category: 'Tormoz tizimi', priceUsd: 24, image: '/images/parts/brake-pads.svg', note: 'Tormoz tizimi uchun demo namuna.' },
    { slug: 'shock-absorber', title: 'old amortizator', oemBase: 96400002, category: 'Xodovoy / Podveska', priceUsd: 42, image: '/images/parts/suspension.svg', note: 'Xodovoy tizimi uchun demo namuna.' },
  ];
  const generatedDemoListings = demoModelNames.flatMap((modelName, modelIndex) => {
    const model = modelByName.get(modelName)!;
    const partsForModel = [0, 1, 2].map(slot => demoPartTemplates[(modelIndex * 3 + slot) % demoPartTemplates.length]);
    return partsForModel.map(part => {
      const partIndex = demoPartTemplates.indexOf(part);
      const priceUsd = part.priceUsd + modelIndex * 2 + partIndex;
      return {
        id: `demo-${model.slug}-${part.slug}-v1`,
        sellerId: (modelIndex + partIndex) % 2 === 0 ? seller.id : andijanSeller.id,
        carModelId: model.id,
        title: `${model.name} ${part.title} (demo)`,
        normalizedTitle: `${model.name} ${part.title} demo`.toLowerCase(),
        oemNumber: String(part.oemBase + modelIndex).padStart(8, '0'),
        category: part.category,
        description: `Demo e’lon. ${part.note} Haqiqiy mahsulot va mavjudlikni bildirmaydi.`,
        priceUsd,
        priceUzs: Math.round(priceUsd * 12800),
        image: part.image,
      };
    });
  });
  const allDemoListings = [...demoListings, ...generatedDemoListings];

  for (const item of allDemoListings) {
    const data = {
      sellerId: item.sellerId,
      title: item.title,
      normalizedTitle: item.normalizedTitle,
      description: item.description,
      oemNumber: 'oemNumber' in item ? item.oemNumber : null,
      category: item.category,
      condition: Condition.NEW,
      priceUsd: item.priceUsd,
      priceUzs: item.priceUzs,
      currency: 'UZS',
      images: [item.image],
      status: ListingStatus.ACTIVE,
    };
    await prisma.listing.upsert({
      where: { id: item.id },
      update: {
        ...data,
        compatibleModels: {
          deleteMany: {},
          create: { carModelId: item.carModelId },
        },
      },
      create: {
        id: item.id,
        ...data,
        compatibleModels: { create: { carModelId: item.carModelId } },
      },
    });
  }
  console.log(`Demo listings seeded: ${allDemoListings.length} sample listings with local images.`);
  console.log(`Vehicle catalog seeded successfully (${UZBEKISTAN_MARKET_MODELS.length} market brand groups plus legacy aliases).`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

