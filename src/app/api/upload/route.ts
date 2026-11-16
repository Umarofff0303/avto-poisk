import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { checkRateLimit } from '@/lib/redis';

export async function POST(req: NextRequest) {
  try {
    // Rate limiting: max 30 uploads per 10 minutes per IP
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

    // Validate mime type
    const validTypes = ['image/webp', 'image/jpeg', 'image/png', 'image/heic'];
    if (!validTypes.includes(file.type) && !file.name.endsWith('.webp')) {
      return NextResponse.json(
        { error: 'Faqat rasm fayllari (WebP, JPEG, PNG) qabul qilinadi' },
        { status: 400 }
      );
    }

    // Max 2MB safety check (compressed WebP should be <150KB)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Fayl hajmi juda katta (maksimal 2MB)' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Generate unique filename with timestamp & hash
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const filename = `part-${uniqueSuffix}.webp`;

    // 1. Check if AWS S3 is configured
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
            ContentType: 'image/webp',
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

    // 2. Local volume fallback (/public/uploads)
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

