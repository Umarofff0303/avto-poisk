import { PrismaClient, Role, ChargeMode, Condition, ListingStatus } from '@prisma/client';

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
      title: 'Cobalt fara chap original', normalizedTitle: 'cobalt fara chap', oemNumber: '94788159',
      category: 'Faralar va Elektr', description: 'Andijon do‘konida mavjud, original chap fara.',
      priceUsd: 58, priceUzs: 740000, image: '/images/parts/cobalt-headlight.svg',
    },
    {
      id: 'demo-sergeli-cobalt-brake-v1', sellerId: seller.id, carModelId: cobalt.id,
      title: 'Cobalt old tormoz kolodkasi', normalizedTitle: 'cobalt tormoz kolodka',
      category: 'Tormoz tizimi', description: 'Cobalt uchun yangi old kolodka.',
      priceUsd: 24, priceUzs: 310000, image: '/images/parts/brake-pads.svg',
    },
    {
      id: 'demo-sergeli-lacetti-suspension-v1', sellerId: seller.id, carModelId: lacetti.id,
      title: 'Gentra / Lacetti old amortizator', normalizedTitle: 'gentra lacetti amortizator',
      category: 'Xodovoy / Podveska', description: 'Gentra va Lacetti uchun old amortizator.',
      priceUsd: 42, priceUzs: 540000, image: '/images/parts/suspension.svg',
    },
  ];
  for (const item of demoListings) {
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
  console.log('Demo listings seeded with local images, including Andijon Cobalt headlight.');
  console.log('Vehicle catalog seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

