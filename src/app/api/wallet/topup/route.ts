import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

const TopupRequestSchema = z.object({
  amount: z.union([z.number(), z.string()]),
  receiptImage: z.string().min(1, 'To‘lov chekining rasmini yuklash majburiy'),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userId = session.user.id as string;

    // Rate limit: max 10 top-up requests per 10 minutes per user
    const rateCheck = await checkRateLimit(`ratelimit:topup:${userId}`, 10, 600);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'To‘lov so‘rovlari soni oshib ketdi. Iltimos, keyinroq urinib ko‘ring' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = TopupRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ma’lumotlar noto‘g‘ri kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { amount, receiptImage } = parsed.data;

    const numericAmount = typeof amount === 'number' ? amount : parseFloat(amount);
    if (!numericAmount || isNaN(numericAmount) || numericAmount < 10000) {
      return NextResponse.json(
        { error: 'Minimal to‘ldirish summasi 10 000 so‘m bo‘lishi kerak' },
        { status: 400 }
      );
    }

    // Create TopUpRequest and WalletTransaction in atomic transaction
    const result = await prisma.$transaction(async (tx) => {
      const topUpRequest = await tx.topUpRequest.create({
        data: {
          sellerId: userId,
          amount: numericAmount,
          receiptImage,
          status: 'PENDING',
        },
      });

      const transaction = await tx.walletTransaction.create({
        data: {
          userId: userId,
          amount: numericAmount,
          type: 'TOP_UP',
          status: 'PENDING',
          receiptUrl: receiptImage,
          topUpRequestId: topUpRequest.id,
        },
      });

      return { topUpRequest, transaction };
    });

    return NextResponse.json({
      success: true,
      requestId: result.topUpRequest.id,
      amount: numericAmount,
      status: 'PENDING',
      message: 'To‘lov so‘rovi qabul qilindi va ma’muriyat tekshiruviga yuborildi',
    });
  } catch (error) {
    console.error('Wallet topup submission error:', error);
    return NextResponse.json(
      { error: 'So‘rovni saqlashda xatolik yuz berdi' },
      { status: 500 }
    );
  }
}

