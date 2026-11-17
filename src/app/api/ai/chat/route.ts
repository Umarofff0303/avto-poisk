import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { normalizeSearchText } from '@/lib/transliteration';
import { checkRateLimit } from '@/lib/redis';

export const runtime = 'nodejs';

interface ChatMessage {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    // 1. Anti-DDoS & LLM abuse protection: 20 prompts per min per IP
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateCheck = await checkRateLimit(`ratelimit:ai_chat:${clientIp}`, 20, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          reply:
            'So‘rovlar chegarasidan oshdingiz. Iltimos, 1 daqiqa kuting va qayta murojaat qiling.',
        },
        { status: 429 }
      );
    }

    // 2. Per-User rate limit if authenticated (prevents account-level quota drainage)
    const session = await auth().catch(() => null);
    if (session?.user?.id) {
      const userRate = await checkRateLimit(`ratelimit:ai_chat:user:${session.user.id}`, 20, 60);
      if (!userRate.allowed) {
        return NextResponse.json(
          {
            reply:
              'Akkountingiz orqali so‘rovlar chegarasidan oshdingiz. Iltimos, 1 daqiqa kuting.',
          },
          { status: 429 }
        );
      }
    }
    const { messages, userContext } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'Xabarlar ro‘yxati talab qilinadi' }, { status: 400 });
    }

    const lastMessage = messages[messages.length - 1];
    const userQuery = lastMessage?.content || '';

    // Search relevant listings from AvtoPoisk database
    let platformProducts: any[] = [];
    try {
      const normalizedQuery = normalizeSearchText(userQuery);
      const searchTokens = normalizedQuery
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .slice(0, 3);

      if (searchTokens.length > 0) {
        platformProducts = await prisma.listing.findMany({
          where: {
            status: 'ACTIVE',
            OR: searchTokens.flatMap((token) => [
              { title: { contains: token, mode: 'insensitive' as const } },
              { normalizedTitle: { contains: token, mode: 'insensitive' as const } },
              { oemNumber: { contains: token, mode: 'insensitive' as const } },
            ]),
          },
          take: 4,
          select: {
            id: true,
            title: true,
            oemNumber: true,
            priceUzs: true,
            priceUsd: true,
            condition: true,
            seller: {
              select: {
                name: true,
                phone: true,
                region: true,
              },
            },
          },
        });
      }
    } catch (dbErr) {
      console.warn('[AI Chat] DB Search warning:', dbErr);
    }

    // Build platform context string
    let platformContextText = '';
    if (platformProducts.length > 0) {
      platformContextText = `\n\n[AVTOPOISK BAZASIDAGI MOS KELUVCHI EHTIYOT QISMLAR]:\n` +
        platformProducts
          .map(
            (p) =>
              `- ID: ${p.id} | Nomi: "${p.title}" | OEM: ${p.oemNumber || 'mavjud emas'} | Holati: ${p.condition} | Narxi: ${Number(p.priceUzs).toLocaleString('uz-UZ')} UZS ($${Number(p.priceUsd)}) | Sotuvchi: ${p.seller?.name || 'Do‘kon'} (${p.seller?.phone || ''}, ${p.seller?.region || 'Toshkent'}) | Havola: /listings/${p.id}`
          )
          .join('\n');
    }

    const systemPrompt = `Sen — "AvtoPoisk" milliy avto ehtiyot qismlari platformasining professional AI maslahatchisi va tajribali avtomexaniksan.
Vazifalaring:
1. O‘zbekiston avtobozoridagi barcha mashinalar (Chevrolet, Daewoo, BYD, Chery, Kia, Hyundai, Toyota, Lada, Isuzu va h.k.) bo‘yicha ehtiyot qismlar, ularning mosligi (sovmestimost), OEM kodlari va diagnostika bo‘yicha aniq maslahat berish.
2. O‘zbekiston avto jargonlarini (granata, stupitsa, nakladka, tyaga, ressor, gidravlika, kalodka, kalenval, rashodmer, svecha, babina va h.k.) to‘liq tushunasan.
3. Agar foydalanuvchi biror detal so‘rasa va quyidagi AvtoPoisk bazasida mos ehtiyot qismlar bo‘lsa, ularni narxi, OEM kodi va havola (/listings/[id]) bilan tavsiya qil.
4. Agar detal bazada topilmasa, foydalanuvchiga AvtoPoisk platformasida bepul "So‘rov qoldirish" (PartRequest) orqali so‘rov ochishni va Telegram bot (@AvtoPoiskapp) orqali mos sotuvchilardan to‘g‘ridan-to‘g‘ri narx takliflari olish mumkinligini tushuntir.
5. Har doim do‘stona, aniq, qisqa va tushunarli o‘zbek tilida (lotin alifbosida) javob ber (rus tilida so‘ralsa, rus tilida).

MUHIM GALLYUTSINATSIYADAN HIMOYA KO‘RSATMALARI:
- Ehtiyot qismlarda OEM kodining bitta harfi yoki raqami farq qilsa ham detal mashinaga tushmasligi mumkin. Shuning uchun hech qachon "bu detal mashinangizga 100% kafolatli tushadi" deb qat'iy yolg‘on kafolat berma.
- Har doim xaridorni OEM kodini mashina tex-pasporti (VIN), eski detal yoki usta bilan solishtirishga unda.
- Agar moslik 100% kafolatlanmagan bo‘lsa, "Ushbu detalning mosligini xarid qilishdan oldin avtomexanik yoki sotuvchi bilan OEM kod orqali tekshirib oling" deb eslat.

${platformContextText}`;

    // Check Gemini API Key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        reply: `Assalomu alaykum! Hozirda AI xizmati o‘rnatilmoqda. Ehtiyot qismlarni qidirish uchun bosh sahifadagi qidiruv terminalidan yoki Telegram botimizdan (@AvtoPoiskapp) foydalanishingiz mumkin.`,
      });
    }

    // Call Google Gemini API
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: systemPrompt,
    });

    // Format conversation history for Gemini
    const contents = messages.slice(-8).map((m: ChatMessage) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const result = await model.generateContent({
      contents,
    });

    const replyText = result.response.text();

    return NextResponse.json({
      reply: replyText,
      matchedProducts: platformProducts,
    });
  } catch (error: any) {
    console.error('[AI Chat API Error]:', error);
    return NextResponse.json(
      {
        reply:
          'Kechirasiz, hozirda so‘rovingizni qayta ishlashda vaqtinchalik uzilish yuz berdi. Iltimos, bir ozdan so‘ng qayta urinib ko‘ring yoki Telegram botimizga (@AvtoPoiskapp) murojaat qiling.',
      },
      { status: 200 }
    );
  }
}
