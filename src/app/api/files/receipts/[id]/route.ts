import { NextRequest } from 'next/server';
import { streamReceiptFile } from '@/lib/receipt-stream';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return streamReceiptFile(id);
}
