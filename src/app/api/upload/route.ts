import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { validateImageMagicBytes } from '@/lib/file-security';
import { getClientIp } from '@/lib/request-ip';
import { optimizeUploadedWebp, uploadAdmissionLimiter } from '@/lib/image-processing';
import { checkContentLengthLimit, ensureDirOnce, QueueSaturatedError, serviceBusyResponse } from '@/lib/load-guard';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MULTIPART_OVERHEAD_BYTES = 256 * 1024;
const RECEIPTS_DIR = path.join(process.cwd(), 'storage', 'receipts');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const ORIGINALS_DIR = path.join(UPLOADS_DIR, 'originals');

let s3ClientPromise: Promise<S3Client> | null = null;

async function getS3Client(): Promise<S3Client> {
  if (!s3ClientPromise) {
    s3ClientPromise = import('@aws-sdk/client-s3').then(
      ({ S3Client: Client }) =>
        new Client({
          region: process.env.AWS_REGION || 'us-east-1',
          credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
          },
        })
    );
  }
  return s3ClientPromise;
}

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

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);
    const rateLimit = await checkRateLimit(`ratelimit:upload:${clientIp}`, 30, 600);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Rasm yuklash limiti oshdi. 10 daqiqadan keyin qayta urinib ko‘ring.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const tooLarge = checkContentLengthLimit(
      req,
      MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES,
      'Rasm hajmi 20 MB dan oshmasin.'
    );
    if (tooLarge) return tooLarge;

    return await uploadAdmissionLimiter.run(async () => {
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
        optimized = await optimizeUploadedWebp(source);
      } catch (error) {
        if (error instanceof QueueSaturatedError) throw error;
        const message =
          error instanceof Error && error.message.includes('2 MB')
            ? error.message
            : 'Rasmni o‘qib bo‘lmadi. Boshqa rasm tanlang.';
        return NextResponse.json({ error: message }, { status: 400 });
      }

      const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
      if (isReceipt) {
        const receiptFilename = `receipt-${receiptUserId}-${uniqueSuffix}.webp`;
        await ensureDirOnce(RECEIPTS_DIR, dir => mkdir(dir, { recursive: true }));
        await writeFile(path.join(RECEIPTS_DIR, receiptFilename), optimized);
        return NextResponse.json({ success: true, receiptId: receiptFilename, url: `/api/receipts/${receiptFilename}` });
      }

      const stem = `part-${uniqueSuffix}`;
      const filename = `${stem}-src-${sourceType.extension}.webp`;
      const originalFilename = `${stem}.${sourceType.extension}`;

      if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET) {
        try {
          const [{ PutObjectCommand }, s3] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()]);
          await Promise.all([
            s3.send(
              new PutObjectCommand({
                Bucket: process.env.AWS_S3_BUCKET,
                Key: `uploads/${filename}`,
                Body: optimized,
                ContentType: 'image/webp',
              })
            ),
            s3.send(
              new PutObjectCommand({
                Bucket: process.env.AWS_S3_BUCKET,
                Key: `uploads/originals/${originalFilename}`,
                Body: source,
                ContentType: sourceType.contentType,
              })
            ),
          ]);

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

      await Promise.all([
        ensureDirOnce(UPLOADS_DIR, dir => mkdir(dir, { recursive: true })),
        ensureDirOnce(ORIGINALS_DIR, dir => mkdir(dir, { recursive: true })),
      ]);
      await Promise.all([
        writeFile(path.join(UPLOADS_DIR, filename), optimized),
        writeFile(path.join(ORIGINALS_DIR, originalFilename), source),
      ]);

      return NextResponse.json({
        success: true,
        url: `/uploads/${filename}`,
        originalUrl: `/uploads/originals/${originalFilename}`,
      });
    });
  } catch (error) {
    if (error instanceof QueueSaturatedError) {
      return serviceBusyResponse(error, 'Rasm yuklash navbati band. Birozdan so‘ng qayta urinib ko‘ring.');
    }
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Rasm yuklashda xatolik yuz berdi.' }, { status: 500 });
  }
}
