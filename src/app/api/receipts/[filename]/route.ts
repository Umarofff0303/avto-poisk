import { NextRequest, NextResponse } from 'next/server';
import { readFile, stat } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const STORAGE_RECEIPTS_DIR = path.join(process.cwd(), 'storage', 'receipts');
const FALLBACK_RECEIPTS_DIR = path.join(process.cwd(), 'private-storage', 'receipts');

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const { filename: rawFilename } = await params;

    // Security: sanitize filename against Directory Traversal (LFI / OWASP)
    const sanitizedFilename = path.basename(rawFilename);
    if (!sanitizedFilename || sanitizedFilename !== rawFilename) {
      return NextResponse.json({ error: 'Noto‘g‘ri fayl identifikatori' }, { status: 400 });
    }

    const currentUserId = session.user.id;
    const currentUserRole = (session.user as any)?.role;
    const isAdmin = currentUserRole === 'ADMIN';

    // 1. Authorization check: ADMIN or Receipt Owner
    if (!isAdmin) {
      // Direct prefix ownership check: receipt-${userId}-... or rcpt_${userId}_...
      let isOwner =
        sanitizedFilename.startsWith(`receipt-${currentUserId}-`) ||
        sanitizedFilename.startsWith(`rcpt_${currentUserId}_`);

      if (!isOwner) {
        // Database verification via TopUpRequest or WalletTransaction
        const [topUp, transaction] = await Promise.all([
          prisma.topUpRequest.findFirst({
            where: {
              sellerId: currentUserId,
              receiptImage: { contains: sanitizedFilename },
            },
            select: { id: true },
          }),
          prisma.walletTransaction.findFirst({
            where: {
              userId: currentUserId,
              OR: [
                { receiptUrl: { contains: sanitizedFilename } },
                { description: { contains: sanitizedFilename } },
              ],
            },
            select: { id: true },
          }),
        ]);

        isOwner = Boolean(topUp || transaction);
      }

      if (!isOwner) {
        return NextResponse.json(
          { error: 'Ushbu to‘lov chekini ko‘rish uchun sizda yetarli ruxsat yo‘q' },
          { status: 403 }
        );
      }
    }

    // 2. Locate private file
    let filePath = path.join(STORAGE_RECEIPTS_DIR, sanitizedFilename);
    if (!existsSync(filePath)) {
      const fallbackPath = path.join(FALLBACK_RECEIPTS_DIR, sanitizedFilename);
      if (existsSync(fallbackPath)) {
        filePath = fallbackPath;
      } else {
        return NextResponse.json({ error: 'Chek fayli serverda topilmadi' }, { status: 404 });
      }
    }

    const fileBuffer = await readFile(filePath);
    const ext = path.extname(sanitizedFilename).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
        ? 'image/webp'
        : 'application/octet-stream';

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[Receipt Secure Stream Error]:', error);
    return NextResponse.json({ error: 'Faylni ochishda xatolik' }, { status: 500 });
  }
}
