import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/redis';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 25 autofill requests per 5 minutes per IP
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateCheck = await checkRateLimit(`ratelimit:ai_autofill:${clientIp}`, 25, 300);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'AI to‘ldirish so‘rovlar chegarasidan oshdingiz. Iltimos, 5 daqiqa kuting.' },
        { status: 429 }
      );
    }

    const { oemNumber, partialTitle, carModel } = await req.json();

    if (!oemNumber && !partialTitle) {
      return NextResponse.json(
        { error: 'Kamida OEM raqami yoki qism nomini kiriting' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'AI xizmati vaqtincha sozlanmagan' },
        { status: 503 }
      );
    }

    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = `Sen O‘zbekiston avtomobil ehtiyot qismlari bozori bo‘yicha ekspert san.
Sotuvchi e’lon berish uchun qisman ma’lumot kiritdi:
- OEM raqami: "${oemNumber || 'noma‘lum'}"
- Dastlabki nomi: "${partialTitle || 'noma‘lum'}"
- Mashina modeli: "${carModel || 'aniqlanmagan'}"

Ushbu detal haqida e’lon uchun to‘liq, professional va sotuvga tayyor ma’lumotlarni shakllantir:
1. title: E’lonning aniq, professional sarlavhasi (masalan: "Old tormoz kolodkasi — Cobalt 2017-2024 (Original GM)")
2. category: Kategoriya ("Tormoz tizimi", "Dvigatel", "Osma tizimi (Xodovoy)", "Elektronika", "Sovutish tizimi", "Kuzov qismlari", "Filtrlar")
3. description: Xaridor uchun ishonchli, texnik va batafsil tavsif (qism materiali, kafolat, moslik yillari)
4. condition: "ORIGINAL" | "NEW" | "ANALOG" | "USED"
5. suggestedBrand: Mos avtomobil brendi (masalan: "Chevrolet", "Daewoo", "BYD", "Hyundai", "Kia")
6. suggestedModel: Mos modeli (masalan: "Cobalt", "Gentra", "Nexia 3", "Spark")

Qat'iy faqat quyidagi JSON formatida javob ber:
{
  "title": string,
  "category": string,
  "description": string,
  "condition": string,
  "suggestedBrand": string,
  "suggestedModel": string,
  "oemNumber": string
}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const data = JSON.parse(text);

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('[AI Autofill Error]:', error);
    return NextResponse.json(
      { error: 'AI orqali ma’lumotlarni to‘ldirishda xatolik: ' + (error.message || '') },
      { status: 500 }
    );
  }
}
