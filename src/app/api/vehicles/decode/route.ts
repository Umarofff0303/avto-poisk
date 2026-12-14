import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/redis';
import { decodeVin } from '@/lib/vin-decoder';

const VinInput = z.object({ vin: z.string().trim().min(17).max(24) });

export async function POST(req: NextRequest) {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const clientIp = forwardedFor?.split(',')[0]?.trim() || 'unknown';
  const rate = await checkRateLimit(`ratelimit:vin:${clientIp}`, 20, 3600);
  if (!rate.allowed) return NextResponse.json({ error: 'VIN so‘rovlari limiti oshdi.' }, { status: 429 });
  const parsed = VinInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'VIN kodi 17 belgidan iborat bo‘lishi kerak.' }, { status: 400 });

  const result = decodeVin(parsed.data.vin);
  return NextResponse.json({
    valid: result.valid,
    error: result.error,
    year: result.year,
    brandId: result.brandId,
    brandName: result.brandName,
    modelName: result.modelName,
  });
}
