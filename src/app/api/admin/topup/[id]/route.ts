import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { publishRealtimeEvent } from '@/lib/realtime';
import { bot } from '@/lib/telegram-bot';

const TopUpActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const { id: topUpId } = await params;
    const body = await req.json().catch(() => null);
    const parsed = TopUpActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Noto‘g‘ri amal', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, reason } = parsed.data;

    // Execute approval or rejection inside atomic Prisma transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Check top-up request status
      const topUp = await tx.topUpRequest.findUnique({
        where: { id: topUpId },
        include: { seller: true },
      });

      if (!topUp) {
        throw new Error('To‘lov so‘rovi topilmadi');
      }

      if (topUp.status !== 'PENDING') {
        throw new Error(`Ushbu to‘lov so‘rovi allaqachon ko‘rib chiqilgan (Holat: ${topUp.status})`);
      }

      const amountNum = Number(topUp.amount);

      if (action === 'APPROVE') {
        // Idempotent atomic update with status: 'PENDING' guard
        const updateResult = await tx.topUpRequest.updateMany({
          where: { id: topUpId, status: 'PENDING' },
          data: {
            status: 'APPROVED',
            adminNotes: reason || 'Tasdiqlandi',
          },
        });

        if (updateResult.count !== 1) {
          throw new Error('Ushbu to‘lov so‘rovi allaqachon ko‘rib chiqilgan');
        }

        // Only increment balance if exactly 1 record was transitioned from PENDING to APPROVED
        const updatedSeller = await tx.user.update({
          where: { id: topUp.sellerId },
          data: {
            walletBalance: { increment: amountNum },
          },
        });

        // Update related WalletTransaction
        await tx.walletTransaction.updateMany({
          where: { topUpRequestId: topUpId },
          data: {
            status: 'COMPLETED',
          },
        });

        return {
          status: 'APPROVED' as const,
          seller: updatedSeller,
          amount: amountNum,
          newBalance: Number(updatedSeller.walletBalance),
        };
      } else {
        // REJECT
        const updateResult = await tx.topUpRequest.updateMany({
          where: { id: topUpId, status: 'PENDING' },
          data: {
            status: 'REJECTED',
            adminNotes: reason || 'Rad etildi',
          },
        });

        if (updateResult.count !== 1) {
          throw new Error('Ushbu to‘lov so‘rovi allaqachon ko‘rib chiqilgan');
        }

        await tx.walletTransaction.updateMany({
          where: { topUpRequestId: topUpId },
          data: {
            status: 'REJECTED',
          },
        });

        return {
          status: 'REJECTED' as const,
          seller: topUp.seller,
          amount: amountNum,
          reason: reason || 'Chek ma’lumotlari noto‘g‘ri yoki noaniq',
        };
      }
    });

    // 2. Dispatch real-time SSE notification to seller
    await publishRealtimeEvent({
      type: 'TOPUP_STATUS_CHANGED',
      targetUserIds: [result.seller.id],
      payload: {
        status: result.status,
        amount: result.amount,
        newBalance: result.status === 'APPROVED' ? result.newBalance : undefined,
        reason: result.status === 'REJECTED' ? result.reason : undefined,
      },
    });

    // 3. Dispatch Telegram Bot notification to seller if telegramId is linked
    if (result.seller.telegramId) {
      try {
        let msg = '';
        if (result.status === 'APPROVED') {
          msg =
            `✅ <b>Hisobingiz to'ldirildi!</b>\n\n` +
            `To'lov summasi: <b>+${new Intl.NumberFormat('uz-UZ').format(result.amount)} so'm</b>\n` +
            `Yangi balansingiz: <b>${new Intl.NumberFormat('uz-UZ').format(result.newBalance || 0)} so'm</b>`;
        } else {
          msg =
            `❌ <b>Hisob to'ldirish so'rovi rad etildi</b>\n\n` +
            `Summa: <b>${new Intl.NumberFormat('uz-UZ').format(result.amount)} so'm</b>\n` +
            `Sabab: <i>${result.reason}</i>\n\n` +
            `Iltimos, to'lov chekini tekshirib qaytadan urinib ko'ring yoki qo'llab-quvvatlashga murojaat qiling.`;
        }

        await bot.api.sendMessage(result.seller.telegramId.toString(), msg, {
          parse_mode: 'HTML',
        });
      } catch (botErr) {
        console.warn('Failed to dispatch Telegram message to seller:', botErr);
      }
    }

    return NextResponse.json({
      success: true,
      action: result.status,
      amount: result.amount,
    });
  } catch (error: any) {
    console.error('Admin topup action error:', error);
    return NextResponse.json(
      { error: error.message || 'To‘lov holatini o‘zgartirishda xatolik' },
      { status: 500 }
    );
  }
}

