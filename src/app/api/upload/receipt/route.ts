import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';
import { uploadAdmissionLimiter } from '@/lib/image-processing';
import { checkContentLengthLimit, ensureDirOnce, QueueSaturatedError, serviceBusyResponse } from '@/lib/load-guard';

export const runtime = 'nodejs';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const PRIVATE_RECEIPTS_DIR = path.join(process.cwd(), 'storage', 'receipts');

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userId = session.user.id;
    const rateCheck = await checkRateLimit(`ratelimit:receipt_upload:${userId}`, 10, 600);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Chek yuklash limiti oshdi. Iltimos, birozdan so‘ng qayta urinib ko‘ring' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const tooLarge = checkContentLengthLimit(
      req,
      MAX_RECEIPT_BYTES + 128 * 1024,
      'Fayl hajmi 5MB dan oshmasligi kerak'
    );
    if (tooLarge) return tooLarge;

    return await uploadAdmissionLimiter.run(async () => {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'To‘lov cheki fayli topilmadi' }, { status: 400 });
      }
      if (file.size < 12 || file.size > MAX_RECEIPT_BYTES) {
        return NextResponse.json({ error: 'Fayl hajmi 5MB dan oshmasligi kerak' }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const magic = validateImageMagicBytes(buffer);
      if (!magic.valid) {
        return NextResponse.json(
          { error: magic.error || 'Noto‘g‘ri fayl formati. Faqat rasm yuklash mumkin' },
          { status: 400 }
        );
      }

      const ext = magic.detectedType === 'png' ? 'png' : magic.detectedType === 'jpeg' ? 'jpg' : 'webp';
      const receiptId = `receipt-${userId}-${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
      const filename = `${receiptId}.${ext}`;

      await ensureDirOnce(PRIVATE_RECEIPTS_DIR, dir => mkdir(dir, { recursive: true }));
      await writeFile(path.join(PRIVATE_RECEIPTS_DIR, filename), buffer);

      return NextResponse.json({
        success: true,
        receiptId: filename,
        url: `/api/receipts/${filename}`,
      });
    });
  } catch (error) {
    if (error instanceof QueueSaturatedError) {
      return serviceBusyResponse(error, 'Chek yuklash navbati band. Birozdan so‘ng qayta urinib ko‘ring.');
    }
    console.error('[Receipt Upload Error]:', error);
    return NextResponse.json({ error: 'Chekni yuklashda server xatosi yuz berdi' }, { status: 500 });
  }
}
