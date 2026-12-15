import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { normalizeSearchText } from '@/lib/transliteration';
import { checkRateLimit } from '@/lib/redis';
import { getClientIp } from '@/lib/request-ip';
import { checkContentLengthLimit, createConcurrencyLimiter, QueueSaturatedError, serviceBusyResponse, withTimeout } from '@/lib/load-guard';

export const runtime = 'nodejs';

const aiChatLimiter = createConcurrencyLimiter('AI Chat', 12, 36, 8000);

interface ChatMessage {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

type GeminiContent = {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
};

function formatGeminiConversation(messages: unknown[]): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const message of messages.slice(-8)) {
    if (!message || typeof message !== 'object') continue;
    const candidate = message as Partial<ChatMessage>;
    if (typeof candidate.content !== 'string' || !candidate.content.trim()) continue;

    const role = candidate.role === 'user'
      ? 'user'
      : candidate.role === 'assistant' || candidate.role === 'model'
        ? 'model'
        : null;
    if (!role) continue;

    // The widget's initial greeting is an assistant message. Gemini conversations
    // must begin with a user turn, so discard leading assistant-only entries.
    if (contents.length === 0 && role !== 'user') continue;

    const previous = contents[contents.length - 1];
    const text = candidate.content.trim();
    if (previous?.role === role) {
      previous.parts[0].text += `\n${text}`;
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  return contents;
}

export async function POST(req: NextRequest) {
  try {
    // 1. Anti-DDoS & LLM abuse protection: 20 prompts per min per IP
    const clientIp = getClientIp(req.headers);
    const rateCheck = await checkRateLimit(`ratelimit:ai_chat:${clientIp}`, 20, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          reply:
            'So‘rovlar chegarasidan oshdingiz. Iltimos, 1 daqiqa kuting va qayta murojaat qiling.',
        },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const tooLarge = checkContentLengthLimit(req, 64 * 1024, 'Xabar hajmi juda katta.');
    if (tooLarge) return tooLarge;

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

    const lastUserMessage = [...messages].reverse().find((message: unknown) =>
      Boolean(message && typeof message === 'object'
        && (message as Partial<ChatMessage>).role === 'user'
        && typeof (message as Partial<ChatMessage>).content === 'string')
    ) as ChatMessage | undefined;
    const userQuery = lastUserMessage?.content?.trim() || '';
    const contents = formatGeminiConversation(messages);
    if (!userQuery || contents.length === 0 || contents[contents.length - 1]?.role !== 'user') {
      return NextResponse.json({ error: 'Yangi foydalanuvchi xabari talab qilinadi' }, { status: 400 });
    }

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
        reply: 'AI maslahatchi hozircha serverda sozlanmagan. Iltimos, administratorga xabar bering.',
      }, { status: 503 });
    }

    // Call Google Gemini API
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: systemPrompt,
    });

    const result = await aiChatLimiter.run(async () => {
      try {
        return await withTimeout(model.generateContent({ contents }), 15_000, 'Gemini Chat');
      } catch (error: any) {
        if (error?.status !== 503) throw error;
        await new Promise((resolve) => setTimeout(resolve, 900));
        return await withTimeout(model.generateContent({ contents }), 15_000, 'Gemini Chat Retry');
      }
    });

    const replyText = result.response.text();

    return NextResponse.json({
      reply: replyText,
      matchedProducts: platformProducts,
    });
  } catch (error: any) {
    if (error instanceof QueueSaturatedError) {
      return serviceBusyResponse(error);
    }
    const apiKey = process.env.GEMINI_API_KEY;
    const status = typeof error?.status === 'number' ? error.status : null;
    const message = String(error?.message || 'Unknown Gemini error')
      .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
      .replace(apiKey || '\u0000', '[redacted]')
      .slice(0, 400);
    console.error('[AI Chat API Error]', {
      status,
      code: typeof error?.code === 'string' ? error.code : null,
      message,
    });
    const reply = status === 503
      ? 'Google Gemini hozir yuqori yuklama sabab vaqtincha javob bermayapti (503). So‘rovingizni birozdan keyin qayta yuboring.'
      : status === 429
        ? 'Google Gemini so‘rov limiti yoki kvotasi vaqtincha oshib ketdi (429). Biroz kutib qayta urinib ko‘ring.'
        : status === 401 || status === 403
          ? 'Google Gemini API kaliti yoki ruxsati rad etildi. Administrator Gemini API sozlamalarini tekshirishi kerak.'
          : 'Kechirasiz, AI maslahatchiga hozir ulanib bo‘lmadi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.';
    return NextResponse.json(
      { reply, error: 'GEMINI_REQUEST_FAILED' },
      { status: status === 429 ? 429 : 503 }
    );
  }
}
