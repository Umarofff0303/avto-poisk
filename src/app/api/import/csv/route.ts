import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';

interface RawCsvRow {
  [key: string]: any;
}

interface ValidatedRow {
  rowNumber: number;
  rawTitle: string;
  rawPrice: number;
  rawCurrency: 'UZS' | 'USD';
  rawOem?: string;
  rawCategory?: string;
}

interface NormalizedPart {
  rowNumber: number;
  title: string;
  normalizedTitle: string;
  oemNumber?: string | null;
  condition: 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG';
  carModelIds: string[];
  priceUzs: number;
  priceUsd: number;
  currency: 'UZS' | 'USD';
  category?: string | null;
}

// Rule-based regex fallback when GEMINI_API_KEY is not configured
function ruleBasedNormalizer(
  row: ValidatedRow,
  modelsCatalog: { id: string; name: string; slug: string }[],
  rate: number
): NormalizedPart {
  const text = row.rawTitle.toLowerCase();

  // Match OEM number pattern (e.g. 96473229, 25182499 - requires at least one digit within the token)
  const oemMatch = text.match(/\b(?=[a-z0-9]*\d)[a-z0-9]{6,12}\b/i);
  const detectedOem = row.rawOem || (oemMatch ? oemMatch[0].toUpperCase() : null);

  // Match condition keywords
  let condition: 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG' = 'NEW';
  if (text.includes('ishlatilgan') || text.includes('b/u') || text.includes('б/у')) {
    condition = 'USED';
  } else if (text.includes('original') || text.includes('gm') || text.includes('оригинал')) {
    condition = 'ORIGINAL';
  } else if (text.includes('dublikat') || text.includes('analog') || text.includes('дубликат')) {
    condition = 'ANALOG';
  }

  // Match car model IDs from catalog
  const matchedModelIds: string[] = [];
  for (const m of modelsCatalog) {
    if (text.includes(m.name.toLowerCase()) || text.includes(m.slug.toLowerCase())) {
      matchedModelIds.push(m.id);
    }
  }

  // Calculate prices
  let priceUzs: number;
  let priceUsd: number;
  if (row.rawCurrency === 'USD') {
    priceUsd = row.rawPrice;
    priceUzs = Math.round(row.rawPrice * rate);
  } else {
    priceUzs = row.rawPrice;
    priceUsd = Math.round((row.rawPrice / rate) * 100) / 100;
  }

  return {
    rowNumber: row.rowNumber,
    title: row.rawTitle.trim(),
    normalizedTitle: row.rawTitle.toLowerCase().trim(),
    oemNumber: detectedOem,
    condition,
    carModelIds: matchedModelIds.length > 0 ? matchedModelIds : [modelsCatalog[0]?.id || 'cobalt'],
    priceUzs,
    priceUsd,
    currency: row.rawCurrency,
    category: row.rawCategory || 'Umumiy',
  };
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const sellerId = session.user.id;
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'CSV yoki Excel fayl yuklanmadi' }, { status: 400 });
    }

    // Read file buffer using xlsx
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawData = XLSX.utils.sheet_to_json<RawCsvRow>(worksheet, { defval: '' });

    if (rawData.length === 0) {
      return NextResponse.json({ error: 'Fayl bo‘sh' }, { status: 400 });
    }

    // 1. Fetch SystemConfig and Car Models catalog
    const [config, user, modelsCatalog] = await Promise.all([
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
      prisma.user.findUnique({ where: { id: sellerId } }),
      prisma.carModel.findMany({ select: { id: true, name: true, slug: true } }),
    ]);

    const effectiveConfig = config || {
      freeListingLimit: 20,
      chargeMode: 'FREE',
      fixedFeeAmount: 5000,
      percentageRate: 2.0,
      usdToUzsRate: 12800.0,
    };
    const rate = Number(effectiveConfig.usdToUzsRate);

    // 2. STRICT FILTER GATE
    // Filter out rows missing "Part Name" OR "Price" <= 0 before calling AI
    const validRows: ValidatedRow[] = [];
    const skippedRows: { row: number; reason: string; data?: any }[] = [];

    rawData.forEach((row, index) => {
      const rowNum = index + 2; // Excel 1-based indexing + header row

      // Find part title from possible column names
      const titleKey = Object.keys(row).find((k) =>
        /^(part\s*name|qism|nomi|title|название|деталь)/i.test(k.trim())
      );
      const title = titleKey ? String(row[titleKey]).trim() : '';

      // Find price from possible column names
      const priceKey = Object.keys(row).find((k) =>
        /^(price|narx|narxi|цена|cost|summa)/i.test(k.trim())
      );
      const rawPriceVal = priceKey ? String(row[priceKey]).trim().replace(/,/g, '.') : '';
      const price = parseFloat(rawPriceVal);

      // Find optional OEM and Category
      const oemKey = Object.keys(row).find((k) => /^(oem|kod|артикул)/i.test(k.trim()));
      const oem = oemKey ? String(row[oemKey]).trim() : undefined;

      const catKey = Object.keys(row).find((k) => /^(category|kategoriya|категория)/i.test(k.trim()));
      const category = catKey ? String(row[catKey]).trim() : undefined;

      // Currency check (USD or UZS)
      const currKey = Object.keys(row).find((k) => /^(currency|valyuta|валюта)/i.test(k.trim()));
      const rawCurr = currKey ? String(row[currKey]).toUpperCase().trim() : '';
      const currency: 'UZS' | 'USD' = rawCurr.includes('USD') || rawCurr.includes('$') ? 'USD' : 'UZS';

      if (!title) {
        skippedRows.push({ row: rowNum, reason: 'Qism nomi (Part Name) mavjud emas' });
        return;
      }

      if (isNaN(price) || price <= 0) {
        skippedRows.push({ row: rowNum, reason: 'Narx noto‘g‘ri yoki 0 ga teng' });
        return;
      }

      validRows.push({
        rowNumber: rowNum,
        rawTitle: title,
        rawPrice: price,
        rawCurrency: currency,
        rawOem: oem,
        rawCategory: category,
      });
    });

    if (validRows.length === 0) {
      return NextResponse.json({
        error: 'Faylda bitta ham to‘g‘ri qator topilmadi',
        skippedCount: skippedRows.length,
        skippedRows,
      }, { status: 400 });
    }

    // 3. Batch Normalization (50 rows per batch) with Gemini or Regex fallback
    const normalizedParts: NormalizedPart[] = [];
    const BATCH_SIZE = 50;

    for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
      const batch = validRows.slice(i, i + BATCH_SIZE);

      let batchNormalized: NormalizedPart[] = [];

      // Check if GEMINI_API_KEY is available
      if (process.env.GEMINI_API_KEY) {
        try {
          const { GoogleGenerativeAI } = await import('@google/generative-ai');
          const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
          const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

          const prompt = `You are an expert auto-parts cataloging AI for Uzbekistan.
Catalog of Car Models (ID and Name): ${JSON.stringify(modelsCatalog.map((m) => ({ id: m.id, name: m.name })))}
Exchange rate USD to UZS: ${rate}

Normalize this array of auto parts into structured JSON array. Return ONLY raw JSON array.
Rows: ${JSON.stringify(batch)}

Schema per item:
{
  "rowNumber": number,
  "title": string,
  "normalizedTitle": string (in Uzbek Latin and Russian),
  "oemNumber": string or null,
  "condition": "NEW" | "USED" | "ORIGINAL" | "ANALOG",
  "carModelIds": string[],
  "priceUzs": number,
  "priceUsd": number,
  "currency": "UZS" | "USD",
  "category": string
}`;

          const result = await model.generateContent(prompt);
          const responseText = result.response.text();
          const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
          batchNormalized = JSON.parse(cleanJson);
        } catch (geminiError) {
          console.warn('Gemini 2.5 Flash batch call failed, using rule-based fallback:', geminiError);
          batchNormalized = batch.map((r) => ruleBasedNormalizer(r, modelsCatalog, rate));
        }
      } else {
        // Rule-based regex fallback
        batchNormalized = batch.map((r) => ruleBasedNormalizer(r, modelsCatalog, rate));
      }

      normalizedParts.push(...batchNormalized);
    }

    // 4. Calculate total import fees according to SystemConfig
    const freeRemaining = Math.max(0, effectiveConfig.freeListingLimit - (user?.freeQuotaUsed || 0));
    const billableCount = Math.max(0, normalizedParts.length - freeRemaining);

    let totalFee = 0;
    if (effectiveConfig.chargeMode === 'FIXED_FEE') {
      totalFee = billableCount * Number(effectiveConfig.fixedFeeAmount);
    } else if (effectiveConfig.chargeMode === 'PERCENTAGE') {
      const billableParts = normalizedParts.slice(freeRemaining);
      totalFee = billableParts.reduce(
        (sum, p) => sum + Math.round(p.priceUzs * (Number(effectiveConfig.percentageRate) / 100)),
        0
      );
    }

    // Check seller wallet balance
    const currentBalance = Number(user?.walletBalance || 0);
    if (totalFee > 0 && currentBalance < totalFee) {
      return NextResponse.json({
        error: `Hamyoningizda yetarli mablag‘ yo‘q. Kerakli summa: ${new Intl.NumberFormat('uz-UZ').format(totalFee)} so‘m. Mavjud: ${new Intl.NumberFormat('uz-UZ').format(currentBalance)} so‘m.`,
        requiredFee: totalFee,
        walletBalance: currentBalance,
        validRowCount: validRows.length,
      }, { status: 402 });
    }

    // 5. Atomic Bulk Database Insertion & Fee Deduction
    await prisma.$transaction(async (tx) => {
      // Deduct fee and update quota
      if (totalFee > 0) {
        await tx.user.update({
          where: { id: sellerId },
          data: {
            walletBalance: { decrement: totalFee },
            freeQuotaUsed: effectiveConfig.freeListingLimit,
          },
        });

        await tx.walletTransaction.create({
          data: {
            userId: sellerId,
            amount: totalFee,
            type: 'LISTING_FEE',
            status: 'COMPLETED',
          },
        });
      } else {
        await tx.user.update({
          where: { id: sellerId },
          data: { freeQuotaUsed: { increment: Math.min(normalizedParts.length, freeRemaining) } },
        });
      }

      // Insert listings
      for (const part of normalizedParts) {
        const created = await tx.listing.create({
          data: {
            sellerId,
            title: part.title,
            normalizedTitle: part.normalizedTitle,
            oemNumber: part.oemNumber,
            condition: part.condition,
            priceUsd: part.priceUsd,
            priceUzs: part.priceUzs,
            currency: part.currency,
            category: part.category,
            status: 'ACTIVE',
            compatibleModels: {
              create: part.carModelIds.map((mId) => ({ carModelId: mId })),
            },
          },
        });

        // Index in Meilisearch
        await indexListing({
          id: created.id,
          title: created.title,
          normalizedTitle: created.normalizedTitle,
          oemNumber: created.oemNumber,
          category: created.category,
          condition: created.condition,
          priceUsd: Number(created.priceUsd),
          priceUzs: Number(created.priceUzs),
          currency: created.currency,
          images: [],
          status: 'ACTIVE',
          region: user?.region,
          sellerId,
          sellerName: user?.name,
          carBrands: [],
          carModels: [],
          carModelIds: part.carModelIds,
          createdAt: Date.now(),
        });
      }
    });

    return NextResponse.json({
      success: true,
      importedCount: normalizedParts.length,
      skippedCount: skippedRows.length,
      feeDeducted: totalFee,
      skippedRows,
      message: `${normalizedParts.length} ta e'lon muvaffaqiyatli import qilindi va Meilisearch qidiruviga joylandi.`,
    });
  } catch (error) {
    console.error('CSV import error:', error);
    return NextResponse.json({ error: 'CSV faylni qayta ishlashda xatolik yuz berdi' }, { status: 500 });
  }
}

