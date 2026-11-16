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

