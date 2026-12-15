import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import * as XLSX from 'xlsx';
import type { Prisma } from '@prisma/client';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListingsBatch, type ListingSearchDoc } from '@/lib/meilisearch';
import { checkContentLengthLimit, createConcurrencyLimiter, QueueSaturatedError, serviceBusyResponse } from '@/lib/load-guard';
import {
  classifyBatchWithSafetySplit,
  type ClassifiedPart,
  type ImportRow,
} from '@/lib/gemini-classifier';

const csvImportLimiter = createConcurrencyLimiter('CSV Import', 2, 6, 10_000);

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
    // Never fallback to modelsCatalog[0] to prevent catalog corruption
    carModelIds: matchedModelIds,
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

    const sessionRole = (session.user as any)?.role;
    if (sessionRole !== 'SELLER' && sessionRole !== 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Faqat sotuvchilar yoki adminlar CSV import qila oladi. Iltimos, sotuvchi sifatida ariza topshiring.',
          requiresApplication: true,
          redirectTo: '/seller/register',
        },
        { status: 403 }
      );
    }

    const sellerId = session.user.id;
    const tooLarge = checkContentLengthLimit(req, 5 * 1024 * 1024 + 256 * 1024, 'Fayl hajmi 5MB dan oshmasligi kerak');
    if (tooLarge) return tooLarge;

    return await csvImportLimiter.run(async () => {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'CSV yoki Excel fayl yuklanmadi' }, { status: 400 });
    }

    // Enforce 5MB file size limit
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Fayl hajmi 5MB dan oshmasligi kerak' }, { status: 400 });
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

    // Enforce 5000 rows limit
    if (rawData.length > 5000) {
      return NextResponse.json({ error: 'Fayldagi qatorlar soni 5000 tadan oshmasligi kerak' }, { status: 400 });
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

    // 3. Batch Normalization (50 rows per batch) with Gemini Safety Split or Rule-Based Fallback
    const fallbackNormalizer = (r: ImportRow): ClassifiedPart => {
      const part = ruleBasedNormalizer(r, modelsCatalog, rate);
      const hasCarModel = part.carModelIds.length > 0;
      return {
        ...part,
        category: part.category || 'Umumiy',
        status: hasCarModel ? 'READY' : 'NEEDS_REVIEW',
        reason: hasCarModel ? undefined : 'unrecognized_car_model',
      };
    };

    let genAIModel: any = null;
    if (process.env.GEMINI_API_KEY) {
      try {
        const { GoogleGenerativeAI } = await import('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        genAIModel = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: 'application/json' },
        });
      } catch (err) {
        console.warn('Could not initialize Gemini model:', err);
      }
    }

    const normalizedParts: ClassifiedPart[] = [];
    const BATCH_SIZE = 50;

    for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
      const batch = validRows.slice(i, i + BATCH_SIZE);
      let batchResults: ClassifiedPart[];

      if (genAIModel) {
        batchResults = await classifyBatchWithSafetySplit(
          batch,
          genAIModel,
          modelsCatalog,
          rate,
          fallbackNormalizer
        );
      } else {
        batchResults = batch.map(fallbackNormalizer);
      }

      normalizedParts.push(...batchResults);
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

    // 5. Atomic Bulk Database Insertion & Fee Deduction (no external HTTP calls inside DB transaction)
    const docsToIndex: ListingSearchDoc[] = [];
    const modelNameById = new Map(modelsCatalog.map((m) => [m.id, m.name]));
    const importedAtMs = Date.now();

    const listingRows: Prisma.ListingCreateManyInput[] = [];
    const modelLinkRows: Prisma.ListingCarModelCreateManyInput[] = [];

    for (const part of normalizedParts) {
      const listingId = `c${randomBytes(12).toString('hex')}`;
      const isNeedsReview = part.status === 'NEEDS_REVIEW';
      const listingStatus = isNeedsReview ? 'DRAFT' : 'ACTIVE';
      const uniqueModelIds = Array.from(new Set(part.carModelIds.filter(Boolean)));

      listingRows.push({
        id: listingId,
        sellerId,
        title: part.title,
        normalizedTitle: part.normalizedTitle,
        oemNumber: part.oemNumber ?? null,
        condition: part.condition,
        priceUsd: part.priceUsd,
        priceUzs: part.priceUzs,
        currency: part.currency,
        category: part.category ?? null,
        status: listingStatus,
      });

      for (const carModelId of uniqueModelIds) {
        modelLinkRows.push({ listingId, carModelId });
      }

      if (listingStatus === 'ACTIVE') {
        docsToIndex.push({
          id: listingId,
          title: part.title,
          normalizedTitle: part.normalizedTitle,
          oemNumber: part.oemNumber,
          category: part.category,
          condition: part.condition,
          priceUsd: Number(part.priceUsd),
          priceUzs: Number(part.priceUzs),
          currency: part.currency,
          images: [],
          status: 'ACTIVE',
          region: user?.region,
          sellerId,
          sellerName: user?.name,
          carBrands: [],
          carModels: uniqueModelIds.map((id) => modelNameById.get(id)).filter((n): n is string => Boolean(n)),
          carModelIds: uniqueModelIds,
          createdAt: importedAtMs,
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      // Deduct fee and update quota atomically
      if (totalFee > 0) {
        const balanceDeduct = await tx.user.updateMany({
          where: {
            id: sellerId,
            walletBalance: { gte: totalFee },
          },
          data: {
            walletBalance: { decrement: totalFee },
            freeQuotaUsed: effectiveConfig.freeListingLimit,
          },
        });

        if (balanceDeduct.count === 0) {
          throw new Error('INSUFFICIENT_FUNDS');
        }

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

      // Batch-insert listings & fitment links cleanly instead of 5000+ sequential round-trips
      const DB_CHUNK_SIZE = 500;
      for (let i = 0; i < listingRows.length; i += DB_CHUNK_SIZE) {
        await tx.listing.createMany({ data: listingRows.slice(i, i + DB_CHUNK_SIZE) });
      }
      const LINK_CHUNK_SIZE = 1000;
      for (let i = 0; i < modelLinkRows.length; i += LINK_CHUNK_SIZE) {
        await tx.listingCarModel.createMany({
          data: modelLinkRows.slice(i, i + LINK_CHUNK_SIZE),
          skipDuplicates: true,
        });
      }
    }, { maxWait: 10_000, timeout: 30_000 });

    if (docsToIndex.length > 0) {
      await indexListingsBatch(docsToIndex);
    }

    const readyParts = normalizedParts.filter((p) => p.status === 'READY');
    const needsReviewParts = normalizedParts.filter((p) => p.status === 'NEEDS_REVIEW');

    return NextResponse.json({
      success: true,
      summary: {
        totalRows: rawData.length,
        validCount: validRows.length,
        skippedCount: skippedRows.length,
        insertedCount: readyParts.length,
        needsReviewCount: needsReviewParts.length,
        feeDeducted: totalFee,
        remainingBalance: Math.max(0, currentBalance - totalFee),
      },
      importedCount: readyParts.length,
      skippedCount: skippedRows.length,
      needsReviewCount: needsReviewParts.length,
      feeDeducted: totalFee,
      skippedRows,
      needsReviewRows: needsReviewParts.map((p) => ({
        row: p.rowNumber,
        title: p.title,
        reason: p.reason || 'ai_blocked',
      })),
      message: `${readyParts.length} ta e'lon muvaffaqiyatli import qilindi va qidiruvga joylandi.${needsReviewParts.length > 0 ? ` ${needsReviewParts.length} ta qator xavfsizlik sababli qo‘lda ko‘rib chiqish uchun saqlandi.` : ''}`,
    });
    });
  } catch (error) {
    if (error instanceof QueueSaturatedError) {
      return serviceBusyResponse(error, 'Import navbati band. Birozdan so‘ng qayta urinib ko‘ring.');
    }
    console.error('CSV import error:', error);
    return NextResponse.json({ error: 'CSV faylni qayta ishlashda xatolik yuz berdi' }, { status: 500 });
  }
}

