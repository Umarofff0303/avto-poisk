import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userId = session.user.id as string;

    const body = await req.json();
    const { amount, receiptImage } = body;

    const numericAmount = parseFloat(amount);
    if (!numericAmount || isNaN(numericAmount) || numericAmount < 10000) {
      return NextResponse.json(
        { error: 'Minimal to‘ldirish summasi 10 000 so‘m bo‘lishi kerak' },
        { status: 400 }
      );
    }

    if (!receiptImage || typeof receiptImage !== 'string') {
      return NextResponse.json(
        { error: 'To‘lov chekining rasmini yuklash majburiy' },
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

