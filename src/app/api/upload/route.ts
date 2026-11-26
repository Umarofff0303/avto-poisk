import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_COMPRESSED_BYTES = 2 * 1024 * 1024;

function detectedImage(buffer: Buffer) {
  const validation = validateImageMagicBytes(buffer);
  if (!validation.valid || !validation.detectedType) return null;

  const extension = {
    jpeg: 'jpg',
    png: 'png',
    webp: 'webp',
    heic: 'heic',
  }[validation.detectedType];
  const contentType = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
  }[validation.detectedType];

  return { extension, contentType };
}

async function createOptimizedImage(buffer: Buffer) {
  const input = sharp(buffer, { limitInputPixels: 40_000_000, failOn: 'warning' })
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true });

  let optimized = await input.clone().webp({ quality: 90, effort: 5 }).toBuffer();
  if (optimized.length > 1_500_000) {
    optimized = await input.clone().webp({ quality: 84, effort: 6 }).toBuffer();
  }
  if (optimized.length > MAX_COMPRESSED_BYTES) {
    optimized = await input.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78, effort: 6 }).toBuffer();
  }
  if (optimized.length > MAX_COMPRESSED_BYTES) throw new Error('Siqilgan rasm hajmi 2 MB dan oshdi. Kichikroq rasm tanlang.');
  return optimized;
}

export async function POST(req: NextRequest) {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateLimit = await checkRateLimit(`ratelimit:upload:${clientIp}`, 30, 600);
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: 'Rasm yuklash limiti oshdi. 10 daqiqadan keyin qayta urinib ko‘ring.' }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) return NextResponse.json({ error: 'Fayl topilmadi.' }, { status: 400 });
    if (file.size < 12 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Rasm hajmi 20 MB dan oshmasin.' }, { status: 400 });
    }

    const source = Buffer.from(await file.arrayBuffer());
    const sourceType = detectedImage(source);
    if (!sourceType) {
      return NextResponse.json({ error: 'Faqat haqiqiy JPEG, PNG, WebP yoki HEIC rasmlar qabul qilinadi.' }, { status: 400 });
    }

    const uploadType = (formData.get('type') as string | null) || req.nextUrl.searchParams.get('type');
    const isReceipt = uploadType === 'receipt';
    let receiptUserId: string | null = null;
    if (isReceipt) {
      const session = await auth();
      if (!session?.user?.id) return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting.' }, { status: 401 });
      receiptUserId = session.user.id;
    }

    let optimized: Buffer;
    try {
      optimized = await createOptimizedImage(source);
    } catch (error) {
      const message = error instanceof Error && error.message.includes('2 MB')
        ? error.message
        : 'Rasmni o‘qib bo‘lmadi. Boshqa rasm tanlang.';
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    if (isReceipt) {
      const receiptFilename = `receipt-${receiptUserId}-${uniqueSuffix}.webp`;
      const receiptsDir = path.join(process.cwd(), 'storage', 'receipts');
      await mkdir(receiptsDir, { recursive: true });
      await writeFile(path.join(receiptsDir, receiptFilename), optimized);
      return NextResponse.json({ success: true, receiptId: receiptFilename, url: `/api/receipts/${receiptFilename}` });
    }

    const stem = `part-${uniqueSuffix}`;
    const filename = `${stem}-src-${sourceType.extension}.webp`;
    const originalFilename = `${stem}.${sourceType.extension}`;

    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET) {
      try {
        const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
        const s3 = new S3Client({
          region: process.env.AWS_REGION || 'us-east-1',
          credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
        });
        await s3.send(new PutObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET,
          Key: `uploads/${filename}`,
          Body: optimized,
          ContentType: 'image/webp',
        }));
        await s3.send(new PutObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET,
          Key: `uploads/originals/${originalFilename}`,
          Body: source,
          ContentType: sourceType.contentType,
        }));

        const baseUrl = process.env.AWS_S3_CUSTOM_DOMAIN
          ? `${process.env.AWS_S3_CUSTOM_DOMAIN}/uploads`
          : `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/uploads`;
        return NextResponse.json({
          success: true,
          url: `${baseUrl}/${filename}`,
          originalUrl: `${baseUrl}/originals/${originalFilename}`,
        });
      } catch (error) {
        console.warn('AWS S3 upload failed, falling back to local storage:', error);
      }
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    const originalsDir = path.join(uploadDir, 'originals');
    await Promise.all([mkdir(uploadDir, { recursive: true }), mkdir(originalsDir, { recursive: true })]);
    await Promise.all([
      writeFile(path.join(uploadDir, filename), optimized),
      writeFile(path.join(originalsDir, originalFilename), source),
    ]);

    return NextResponse.json({
      success: true,
      url: `/uploads/${filename}`,
      originalUrl: `/uploads/originals/${originalFilename}`,
    });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Rasm yuklashda xatolik yuz berdi.' }, { status: 500 });
  }
}
