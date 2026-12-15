import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const CreateSellerSchema = z.object({
  name: z.string().min(2, "Do'kon yoki sotuvchi nomi kamida 2 harfdan iborat bo'lishi kerak"),
  phone: z.string().min(7, "Telefon raqamini to'g'ri kiriting"),
  contractNumber: z.string().min(1, 'Shartnoma raqamini kiriting'),
  telegramUsername: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  specializationBrands: z.array(z.string()).default([]),
  walletBalance: z.number().min(0).default(0),
});

const UpdateSellerSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['BUYER', 'SELLER', 'ADMIN']).optional(),
  name: z.string().optional(),
  phone: z.string().optional(),
  contractNumber: z.string().optional().nullable(),
  telegramUsername: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  specializationBrands: z.array(z.string()).optional(),
  walletBalance: z.number().min(0).optional(),
});

// GET /api/admin/sellers - list all sellers and buyers for admin management
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat etilmagan' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const roleFilter = searchParams.get('role'); // 'SELLER' | 'BUYER' | null

    const whereClause: any = {};
    if (roleFilter && ['SELLER', 'BUYER', 'ADMIN'].includes(roleFilter)) {
      whereClause.role = roleFilter;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        contractNumber: true,
        telegramId: true,
        telegramUsername: true,
        role: true,
        region: true,
        specializationBrands: true,
        walletBalance: true,
        freeQuotaUsed: true,
        createdAt: true,
        _count: {
          select: {
            listings: true,
            requestOffers: true,
          },
        },
      },
    });

    const serialized = users.map((u) => ({
      ...u,
      telegramId: u.telegramId ? u.telegramId.toString() : null,
      walletBalance: Number(u.walletBalance),
    }));

    return NextResponse.json(serialized);
  } catch (error: any) {
    console.error('[AdminSellers GET Error]:', error);
    return NextResponse.json({ error: 'Sotuvchilarni yuklashda xatolik' }, { status: 500 });
  }
}

// POST /api/admin/sellers - register a new seller by contract
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat etilmagan' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = CreateSellerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const cleanUsername = data.telegramUsername
      ? data.telegramUsername.replace(/^@/, '').trim()
      : null;

    // Check if phone or telegram username is already in use
    if (cleanUsername) {
      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            { telegramUsername: { equals: cleanUsername, mode: 'insensitive' } },
            { telegramUsername: { equals: `@${cleanUsername}`, mode: 'insensitive' } },
          ],
        },
      });

      if (existing) {
        // Upgrade existing user to SELLER with contract
        const updated = await prisma.$transaction(async (tx) => {
          const u = await tx.user.update({
            where: { id: existing.id },
            data: {
              name: data.name,
              phone: data.phone,
              contractNumber: data.contractNumber,
              region: data.region || existing.region,
              specializationBrands: data.specializationBrands.length > 0 ? data.specializationBrands : existing.specializationBrands,
              role: 'SELLER',
              walletBalance: { increment: data.walletBalance },
            },
          });

          if (data.walletBalance > 0) {
            await tx.walletTransaction.create({
              data: {
                userId: existing.id,
                amount: data.walletBalance,
                type: 'ADMIN_ADJUSTMENT',
                status: 'COMPLETED',
                balanceAfter: Number(u.walletBalance),
                description: `Admin tomonidan shartnoma asosida balans to‘ldirildi: +${data.walletBalance.toLocaleString('uz-UZ')} UZS`,
              },
            });
          }

          return u;
        });

        return NextResponse.json({
          message: 'Mavjud foydalanuvchi muvaffaqiyatli sotuvchiga (SELLER) aylantirildi',
          user: {
            ...updated, passwordHash: undefined,
            telegramId: updated.telegramId ? updated.telegramId.toString() : null,
            walletBalance: Number(updated.walletBalance),
          },
        });
      }
    }

    const newSeller = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          name: data.name,
          phone: data.phone,
          contractNumber: data.contractNumber,
          telegramUsername: cleanUsername,
          region: data.region || 'Toshkent shahar',
          specializationBrands: data.specializationBrands,
          role: 'SELLER',
          walletBalance: data.walletBalance,
        },
      });

      if (data.walletBalance > 0) {
        await tx.walletTransaction.create({
          data: {
            userId: u.id,
            amount: data.walletBalance,
            type: 'ADMIN_ADJUSTMENT',
            status: 'COMPLETED',
            balanceAfter: data.walletBalance,
            description: `Admin yangi sotuvchi hisobiga dastlabki balans kiritdi: +${data.walletBalance.toLocaleString('uz-UZ')} UZS`,
          },
        });
      }

      return u;
    });

    return NextResponse.json({
      message: 'Yangi sotuvchi shartnoma asosida muvaffaqiyatli yaratildi',
      user: {
        ...newSeller, passwordHash: undefined,
        telegramId: newSeller.telegramId ? newSeller.telegramId.toString() : null,
        walletBalance: Number(newSeller.walletBalance),
      },
    }, { status: 201 });
  } catch (error: any) {
    console.error('[AdminSellers POST Error]:', error);
    return NextResponse.json({ error: 'Sotuvchi yaratishda xatolik yuz berdi' }, { status: 500 });
  }
}

// PATCH /api/admin/sellers - update role, contract, brands, balance
export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat etilmagan' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateSellerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { userId, ...updateData } = parsed.data;

    if (userId === session.user.id && updateData.role && updateData.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'O‘zingizning administrator rolingizni pasaytira olmaysiz' },
        { status: 400 }
      );
    }

    // Financial Audit & Double-Entry Ledger Protection:
    // If admin modifies walletBalance, it MUST be recorded in WalletTransaction
    const updated = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          walletBalance: true,
          storeName: true,
          contractNumber: true,
          phone: true,
          region: true,
          specializationBrands: true,
        },
      });

      if (!existingUser) {
        throw new Error('Foydalanuvchi topilmadi');
      }

      if (updateData.walletBalance !== undefined) {
        const currentBalance = Number(existingUser.walletBalance);
        const newBalance = Number(updateData.walletBalance);
        const delta = newBalance - currentBalance;

        if (delta !== 0) {
          await tx.walletTransaction.create({
            data: {
              userId,
              amount: Math.abs(delta),
              type: 'ADMIN_ADJUSTMENT',
              status: 'COMPLETED',
              balanceAfter: newBalance,
              description: `Admin qo‘lda balansni o‘zgartirdi: ${delta > 0 ? '+' : ''}${delta.toLocaleString('uz-UZ')} UZS (Admin: ${session.user?.name || session.user?.id})`,
            },
          });
        }
      }

      const nextData: typeof updateData & {
        storeName?: string | null;
        phone?: string | null;
        region?: string | null;
      } = { ...updateData };

      if (updateData.role === 'SELLER') {
        const pendingApp = await tx.sellerApplication.findFirst({
          where: { userId, status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
        });
        if (pendingApp) {
          await tx.sellerApplication.update({
            where: { id: pendingApp.id },
            data: {
              status: 'APPROVED',
              reviewedAt: new Date(),
              reviewedBy: session.user.id,
            },
          });
          if (!existingUser.storeName && !nextData.name) {
            nextData.storeName = pendingApp.storeName;
          }
          if (!existingUser.phone && !nextData.phone) {
            nextData.phone = pendingApp.phone;
          }
          if (!existingUser.region && !nextData.region) {
            nextData.region = pendingApp.region;
          }
          if ((!existingUser.specializationBrands || existingUser.specializationBrands.length === 0) && !nextData.specializationBrands) {
            nextData.specializationBrands = pendingApp.specializationBrands;
          }
        }
      }

      return tx.user.update({
        where: { id: userId },
        data: nextData,
      });
    });

    return NextResponse.json({
      message: 'Foydalanuvchi muvaffaqiyatli yangilandi',
      user: {
        ...updated, passwordHash: undefined,
        telegramId: updated.telegramId ? updated.telegramId.toString() : null,
        walletBalance: Number(updated.walletBalance),
      },
    });
  } catch (error: any) {
    console.error('[AdminSellers PATCH Error]:', error);
    return NextResponse.json({ error: 'Yangilashda xatolik' }, { status: 500 });
  }
}
