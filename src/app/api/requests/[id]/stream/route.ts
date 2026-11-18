import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { subscribeToRealtimeEvents, RealtimeEvent } from '@/lib/realtime';
import { verifyGuestToken } from '@/lib/guest-token';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // STRICT ACCESS CONTROL: Check session or guestToken FIRST to prevent DB load & unauthenticated SSE scraping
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

  // 1. Fetch PartRequest and verify authorization
  const partRequest = await prisma.partRequest.findUnique({
    where: { id: requestId },
  });

  if (!partRequest) {
    return new Response(JSON.stringify({ error: 'So‘rov topilmadi' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Authorization: Only the buyer (registered or guest owner), participating sellers, or admin can stream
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

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // 1. Connected handshake
      controller.enqueue(
        encoder.encode(
          `event: connected\ndata: ${JSON.stringify({ status: 'connected', requestId, time: Date.now() })}\n\n`
        )
      );

      // 2. Periodic keep-alive ping every 20 seconds (heartbeat)
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          clearInterval(pingInterval);
        }
      }, 20000);

      // 3. Subscribe to multiplexed shared event bus (Backed by single Redis Pub/Sub subscriber)
      // Eliminates connection pool exhaustion and memory leaks
      const unsubscribe = subscribeToRealtimeEvents((event: RealtimeEvent) => {
        try {
          if (
            event.payload?.requestId === requestId ||
            (event.targetUserIds && user?.id && event.targetUserIds.includes(user.id))
          ) {
            const payload = { ...event.payload };
            if (!isOwner && !isAdmin && !isSeller) {
              if (payload.buyerPhone) delete payload.buyerPhone;
              if (payload.phone) delete payload.phone;
            }
            const dataStr = `event: ${event.type}\ndata: ${JSON.stringify(payload)}\n\n`;
            controller.enqueue(encoder.encode(dataStr));
          }
        } catch (err) {
          console.error('Error dispatching SSE event:', err);
        }
      });

      // 4. Cleanup on abort / client disconnect
      req.signal.addEventListener('abort', () => {
        clearInterval(pingInterval);
        unsubscribe();
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // Disable Nginx buffering
    },
  });
}
