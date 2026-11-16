import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getRedisClient } from '@/lib/redis';
import { subscribeToRealtimeEvents, RealtimeEvent } from '@/lib/realtime';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: requestId } = await params;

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

  const session = await auth().catch(() => null);
  const user = session?.user;

  // Authorization: if partRequest has buyerId, only buyer and admin can stream
  if (partRequest.buyerId && user) {
    const isOwner = user.id === partRequest.buyerId;
    const isAdmin = (user as any).role === 'ADMIN';
    if (!isOwner && !isAdmin) {
      return new Response(JSON.stringify({ error: 'Ruxsat berilmagan' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  const encoder = new TextEncoder();

  // Create dedicated Redis subscriber if Redis is available
  const redisMaster = getRedisClient();
  let redisSub: any = null;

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

      // 3. Subscribe to local EventEmitter bus
      const unsubscribeLocal = subscribeToRealtimeEvents((event: RealtimeEvent) => {
        try {
          if (
            event.payload?.requestId === requestId ||
            (event.targetUserIds && user?.id && event.targetUserIds.includes(user.id))
          ) {
            const dataStr = `event: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`;
            controller.enqueue(encoder.encode(dataStr));
          }
        } catch (err) {
          console.error('Error dispatching SSE event:', err);
        }
      });

      // 4. Subscribe to dedicated Redis Pub/Sub channel if Redis available
      if (redisMaster) {
        try {
          redisSub = redisMaster.duplicate();
          await redisSub.connect().catch(() => {});
          const channelName = `request:${requestId}`;
          await redisSub.subscribe(channelName);
          redisSub.on('message', (ch: string, message: string) => {
            if (ch === channelName) {
              try {
                const parsed = JSON.parse(message);
                controller.enqueue(
                  encoder.encode(`event: OFFER_SUBMITTED\ndata: ${JSON.stringify(parsed)}\n\n`)
                );
              } catch {}
            }
          });
        } catch (err) {
          redisSub = null;
        }
      }

      // 5. Cleanup on abort / client disconnect
      req.signal.addEventListener('abort', () => {
        clearInterval(pingInterval);
        unsubscribeLocal();
        if (redisSub) {
          try {
            redisSub.quit().catch(() => redisSub.disconnect());
          } catch {}
        }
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
