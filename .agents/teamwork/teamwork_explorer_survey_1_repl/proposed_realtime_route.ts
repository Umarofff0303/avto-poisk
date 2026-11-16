import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { subscribeToRealtimeEvents, RealtimeEvent } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await auth().catch(() => null);
  const user = session?.user;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // 1. Initial connection established message
      controller.enqueue(
        encoder.encode(`event: connected\ndata: ${JSON.stringify({ status: 'connected', time: Date.now() })}\n\n`)
      );

      // 2. Periodic keep-alive ping to prevent mobile network timeouts (every 15s)
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          clearInterval(pingInterval);
        }
      }, 15000);

      // 3. Subscribe to event bus
      const unsubscribe = subscribeToRealtimeEvents((event: RealtimeEvent) => {
        try {
          // Event targeting filter
          let shouldDeliver = false;

          if (!event.targetUserIds && !event.targetRoles && !event.targetBrands) {
            // General broadcast
            shouldDeliver = true;
          } else if (user?.id && event.targetUserIds?.includes(user.id)) {
            // Direct to user
            shouldDeliver = true;
          } else if (user && (user as any).role && event.targetRoles?.includes((user as any).role)) {
            // Target by role (e.g. all SELLERS or ADMIN)
            if (event.targetBrands && event.targetBrands.length > 0) {
              // Further check seller's specializationBrands
              const sellerBrands: string[] = (user as any).specializationBrands || [];
              if (sellerBrands.some((b) => event.targetBrands?.includes(b))) {
                shouldDeliver = true;
              }
            } else {
              shouldDeliver = true;
            }
          }

          if (shouldDeliver) {
            const dataStr = `event: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`;
            controller.enqueue(encoder.encode(dataStr));
          }
        } catch (err) {
          console.error('Error sending SSE message:', err);
        }
      });

      // 4. Handle client disconnection
      req.signal.addEventListener('abort', () => {
        clearInterval(pingInterval);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Connection already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // Critical: Disables Nginx SSE buffering
    },
  });
}

