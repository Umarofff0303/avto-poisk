import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createManagedSseResponse } from '@/lib/realtime';
import { verifyGuestToken } from '@/lib/guest-token';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session = null;
  try {
    session = await auth();
  } catch {
    session = null;
  }
  const user = session?.user;

  const { id: requestId } = await params;
  const guestToken =
    req.cookies?.get?.('guestToken')?.value ||
    req.headers?.get?.('cookie')?.match(/(?:^|;\s*)guestToken=([^;]+)/)?.[1];
  const isGuestForThis = verifyGuestToken(guestToken, requestId);

  if (!user?.id && !isGuestForThis) {
    return new Response(JSON.stringify({ error: 'Avtorizatsiyadan o‘ting' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const partRequest = await prisma.partRequest.findUnique({
    where: { id: requestId },
  });

  if (!partRequest) {
    return new Response(JSON.stringify({ error: 'So‘rov topilmadi' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const isGuestOwner = !partRequest.buyerId && isGuestForThis;
  const isOwner = Boolean((user?.id && partRequest.buyerId && user.id === partRequest.buyerId) || isGuestOwner);
  const isAdmin = (user as any)?.role === 'ADMIN';
  const isSeller = (user as any)?.role === 'SELLER';

  if (!isOwner && !isAdmin && !isSeller) {
    return new Response(JSON.stringify({ error: 'Ruxsat berilmagan' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return createManagedSseResponse(req, {
    initialPayload: { status: 'connected', requestId, time: Date.now() },
    heartbeatMs: 20_000,
    onEvent: (event) => {
      if (
        event.payload?.requestId !== requestId &&
        !(event.targetUserIds && user?.id && event.targetUserIds.includes(user.id))
      ) {
        return null;
      }

      const payload = { ...event.payload };
      if (!isOwner && !isAdmin && !isSeller) {
        if (payload.buyerPhone) delete payload.buyerPhone;
        if (payload.phone) delete payload.phone;
      }
      return { type: event.type, payload };
    },
  });
}
