import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting: max 30 uploads per 10 minutes per IP (Anti-flood / DDoS protection)
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateLimit = await checkRateLimit(`ratelimit:upload:${clientIp}`, 30, 600);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Rasm yuklash limiti oshdi. Iltimos, 10 daqiqadan keyin qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Fayl topilmadi' }, { status: 400 });
    }

    // 2. Max 2MB safety check (compressed WebP should be <150KB)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Fayl hajmi juda katta (maksimal 2MB)' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // 3. Antivirus & Magic Bytes Deep Inspection
    const magicCheck = validateImageMagicBytes(buffer);
    if (!magicCheck.valid) {
      return NextResponse.json(
        { error: magicCheck.error || 'Fayl formati xavfsizlik tekshiruvidan o‘tmadi' },
        { status: 400 }
      );
    }

    // 4. Safe sanitized extension based on detected magic bytes (prevents extension spoofing)
    const ext = magicCheck.detectedType === 'png' ? 'png' : magicCheck.detectedType === 'jpeg' ? 'jpg' : 'webp';
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;

    // Handle protected receipts separately from public uploads
    const uploadType = (formData.get('type') as string | null) || req.nextUrl.searchParams.get('type');
    const isReceipt = uploadType === 'receipt';

    if (isReceipt) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
      }

      const receiptFilename = `receipt-${session.user.id}-${uniqueSuffix}.${ext}`;
      const receiptsDir = path.join(process.cwd(), 'storage', 'receipts');
      await mkdir(receiptsDir, { recursive: true });
      const filePath = path.join(receiptsDir, receiptFilename);
      await writeFile(filePath, buffer);

      return NextResponse.json({
        success: true,
        receiptId: receiptFilename,
        url: `/api/receipts/${receiptFilename}`,
      });
    }

    const filename = `part-${uniqueSuffix}.${ext}`;

    // 5. Check if AWS S3 is configured
    if (
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_S3_BUCKET
    ) {
      try {
        // @ts-ignore - optional AWS S3 runtime dependency
        const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
        const s3 = new S3Client({
          region: process.env.AWS_REGION || 'us-east-1',
          credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          },
        });

        await s3.send(
          new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET,
            Key: `uploads/${filename}`,
            Body: buffer,
            ContentType: `image/${ext}`,
          })
        );

        const s3Url = process.env.AWS_S3_CUSTOM_DOMAIN
          ? `${process.env.AWS_S3_CUSTOM_DOMAIN}/uploads/${filename}`
          : `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/uploads/${filename}`;

        return NextResponse.json({ success: true, url: s3Url });
      } catch (s3Error) {
        console.warn('AWS S3 upload failed, falling back to local storage:', s3Error);
      }
    }

    // 6. Local volume storage (/public/uploads)
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadDir, { recursive: true });

    const filePath = path.join(uploadDir, filename);
    await writeFile(filePath, buffer);

    const publicUrl = `/uploads/${filename}`;
    return NextResponse.json({ success: true, url: publicUrl });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Fayl yuklashda xatolik yuz berdi' }, { status: 500 });
  }
}
