import { NextRequest } from 'next/server';
import { streamReceiptFile } from '@/lib/receipt-stream';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  return streamReceiptFile(filename);
}
