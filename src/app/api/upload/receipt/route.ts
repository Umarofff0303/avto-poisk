import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';

export const runtime = 'nodejs';

// Storage directory outside public folder
const PRIVATE_RECEIPTS_DIR = path.join(process.cwd(), 'storage', 'receipts');

export async function POST(req: NextRequest) {
  try {
    // 1. Authentication check
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userId = session.user.id;

    // 2. Anti-flood rate limiting: 10 receipt uploads per 10 minutes per user
    const rateCheck = await checkRateLimit(`ratelimit:receipt_upload:${userId}`, 10, 600);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Chek yuklash limiti oshdi. Iltimos, birozdan so‘ng qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'To‘lov cheki fayli topilmadi' }, { status: 400 });
    }

    // 3. Max size check: 5MB
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Fayl hajmi 5MB dan oshmasligi kerak' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // 4. Magic bytes security check
    const magic = validateImageMagicBytes(buffer);
    if (!magic.valid) {
      return NextResponse.json(
        { error: magic.error || 'Noto‘g‘ri fayl formati. Faqat rasm yuklash mumkin' },
        { status: 400 }
      );
    }

    // 5. Generate secure random filename & save to PRIVATE directory
    const ext = magic.detectedType === 'png' ? 'png' : magic.detectedType === 'jpeg' ? 'jpg' : 'webp';
    const receiptId = `receipt-${userId}-${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
    const filename = `${receiptId}.${ext}`;

    await mkdir(PRIVATE_RECEIPTS_DIR, { recursive: true });
    const targetPath = path.join(PRIVATE_RECEIPTS_DIR, filename);
    await writeFile(targetPath, buffer);

    // Secure endpoint URL that streams with auth check
    const secureUrl = `/api/receipts/${filename}`;

    return NextResponse.json({
      success: true,
      receiptId: filename,
      url: secureUrl,
    });
  } catch (error) {
    console.error('[Receipt Upload Error]:', error);
    return NextResponse.json({ error: 'Chekni yuklashda server xatosi yuz berdi' }, { status: 500 });
  }
}
