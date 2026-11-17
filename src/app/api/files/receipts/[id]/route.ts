import { NextRequest, NextResponse } from 'next/server';
import { readFile, stat } from 'fs/promises';
import path from 'path';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

const PRIMARY_RECEIPTS_DIR = path.join(process.cwd(), 'storage', 'receipts');
const FALLBACK_RECEIPTS_DIR = path.join(process.cwd(), 'private-storage', 'receipts');

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    // Security: sanitize filename against Directory Traversal (LFI)
    const sanitizedFilename = path.basename(rawId);
    if (!sanitizedFilename || sanitizedFilename !== rawId) {
      return NextResponse.json({ error: 'Noto‘g‘ri fayl identifikatori' }, { status: 400 });
    }

    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const currentUserId = session.user.id;
    const currentUserRole = (session.user as any)?.role;

    // 1. Authorization check: Admin has full access
    const isAdmin = currentUserRole === 'ADMIN';

    if (!isAdmin) {
      // Find if this receipt belongs to the user via TopUpRequest or WalletTransaction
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

      const isOwner = Boolean(topUp || transaction);
      if (!isOwner) {
        return NextResponse.json(
          { error: 'Ushbu to‘lov chekini ko‘rish uchun sizda yetarli ruxsat yo‘q' },
          { status: 403 }
        );
      }
    }

    // 2. Read private file
    let filePath = path.join(PRIMARY_RECEIPTS_DIR, sanitizedFilename);
    try {
      await stat(filePath);
    } catch {
      filePath = path.join(FALLBACK_RECEIPTS_DIR, sanitizedFilename);
      try {
        await stat(filePath);
      } catch {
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
