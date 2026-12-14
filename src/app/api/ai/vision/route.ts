import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';
import sharp from 'sharp';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting: 15 visual inspections per 5 minutes per IP
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateCheck = await checkRateLimit(`ratelimit:ai_vision:${clientIp}`, 15, 300);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Rasm orqali qidiruv limiti oshdi. Iltimos, 5 daqiqa kuting.' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('image') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Rasm fayli yuklanmadi' }, { status: 400 });
    }

    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'Rasm hajmi 8 MB dan oshmasin.' }, { status: 413 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // 2. Validate magic bytes (antivirus check)
    const magicCheck = validateImageMagicBytes(buffer);
    if (!magicCheck.valid || !['jpeg', 'png', 'webp'].includes(magicCheck.detectedType || '')) {
      return NextResponse.json(
        { error: magicCheck.error || 'Noto‘g‘ri rasm formati' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'AI xizmati vaqtincha faol emas.',
          fallback: true,
        },
        { status: 503 }
      );
    }

    // 3. Call Google Gemini Vision
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = `Sen O‘zbekiston avtomobil bozori (Chevrolet, Daewoo, BYD, Kia, Hyundai, Chery, Toyota) bo‘yicha professional avtomexanik va ehtiyot qismlar ekspertisan.
Ushbu rasmni chuqur tahlil qil:
1. Agar bu avtomobil ehtiyot qismi bo‘lsa:
   - partNameUz: Qismning o‘zbek tilidagi aniq nomi (masalan: "Old tormoz kolodkasi", "Stupitsa podshipnigi", "Amortizator", "Gidravlika nasosi")
   - partNameRu: Rus tilidagi nomi ("Тормозные колодки", "Ступичный подшипник")
   - suggestedQuery: Qidiruv tizimiga kiritish uchun eng qulay qisqa qidiruv so‘zi (masalan: "Cobalt kolodka" yoki OEM kodi)
   - estimatedOem: Agar detalda yoki markirovkada OEM raqami ko‘rinsa yoz, aks holda null
   - detectedCarModel: Qaysi mashinaga tushishi (masalan: "Cobalt", "Gentra", "Nexia 3", "Spark", "Tracker", "BYD Song Plus")
   - confidence: "HIGH" | "MEDIUM" | "LOW"
   - description: Qisqa texnik tushuntirish va diagnostika maslahati

2. Agar bu tex-pasport yoki VIN kod bo‘lsa:
   - vin: 17 xonali VIN kod
   - carBrand: Avtomobil markasi
   - carYear: Yili

Qat'iy faqat quyidagi JSON formatida javob ber:
{
  "isAutomotive": boolean,
  "partNameUz": string,
  "partNameRu": string,
  "suggestedQuery": string,
  "estimatedOem": string | null,
  "detectedCarModel": string | null,
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "description": string
}`;

    let normalizedImage: Buffer;
    try {
      normalizedImage = await sharp(buffer, { limitInputPixels: 20_000_000 })
        .rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 }).toBuffer();
    } catch {
      return NextResponse.json({ error: 'Rasmni o‘qib bo‘lmadi. Boshqa fayl tanlang.' }, { status: 400 });
    }

    // Re-encoding strips EXIF and location metadata before sending the image to the model.
    const base64Data = normalizedImage.toString('base64');
    const mimeType = 'image/webp';

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Data,
          mimeType,
        },
      },
    ]);

    const rawText = result.response.text();
    let parsedAnalysis: any;
    try {
      parsedAnalysis = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'AI javobini o‘qib bo‘lmadi', raw: rawText },
        { status: 502 }
      );
    }

    // 4. Search matching listings in database for the identified part
    let matchedListings: any[] = [];
    if (parsedAnalysis.suggestedQuery) {
      const searchTokens = parsedAnalysis.suggestedQuery.split(/\s+/).filter((t: string) => t.length >= 3);
      if (searchTokens.length > 0) {
        matchedListings = await prisma.listing.findMany({
          where: {
            status: 'ACTIVE',
            OR: searchTokens.map((t: string) => ({
              title: { contains: t, mode: 'insensitive' as const },
            })),
          },
          take: 4,
          select: {
            id: true,
            title: true,
            oemNumber: true,
            priceUzs: true,
            priceUsd: true,
            condition: true,
            images: true,
            seller: {
              select: { name: true, region: true },
            },
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      analysis: parsedAnalysis,
      matchedListings,
    });
  } catch (error: any) {
    console.error('[AI Vision Error]:', error);
    return NextResponse.json(
      { error: 'Rasm tahlilida xatolik yuz berdi: ' + (error.message || 'Noma‘lum xato') },
      { status: 500 }
    );
  }
}
