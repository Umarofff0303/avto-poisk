import { EventEmitter } from 'events';
import type { NextRequest } from 'next/server';

export type RealtimeEventType =
  | 'PART_REQUEST_CREATED'
  | 'OFFER_SUBMITTED'
  | 'OFFER_ACCEPTED'
  | 'TOPUP_STATUS_CHANGED'
  | 'NEW_NOTIFICATION';

export interface RealtimeEvent {
  type: RealtimeEventType;
  targetUserIds?: string[]; // Specific user recipients or empty for broadcast
  targetRoles?: ('BUYER' | 'SELLER' | 'ADMIN')[];
  targetBrands?: string[]; // e.g. for matching sellers with specializationBrands
  payload: any;
  timestamp: number;
}

// Global in-memory EventEmitter fallback for single-instance Docker / Dev
declare global {
  var __realtimeEmitter: EventEmitter | undefined;
}

const localEmitter: EventEmitter = global.__realtimeEmitter || new EventEmitter();
if (process.env.NODE_ENV !== 'production') {
  global.__realtimeEmitter = localEmitter;
}
const MAX_SSE_CONNECTIONS = 1000;
localEmitter.setMaxListeners(MAX_SSE_CONNECTIONS + 50);

let activeSseConnections = 0;
let redisPublisher: any = null;
let redisSubscriber: any = null;

// Initialize Redis if configured
async function initRedis() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.REDIS_URL && !redisPublisher) {
    try {
      const Redis = (await import('ioredis')).default;
      redisPublisher = new Redis(process.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        commandTimeout: 1500,
        enableOfflineQueue: false,
      });
      redisSubscriber = new Redis(process.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        enableOfflineQueue: false,
      });

      redisPublisher.on('error', () => {
        // Silently capture error in dev/build
      });
      redisSubscriber.on('error', () => {
        // Silently capture error in dev/build
      });

      await Promise.all([redisPublisher.connect().catch(() => {}), redisSubscriber.connect().catch(() => {})]);

      if (redisSubscriber.status === 'ready') {
        await redisSubscriber.subscribe('avtopoisk:realtime');
        redisSubscriber.on('message', (channel: string, message: string) => {
          if (channel === 'avtopoisk:realtime') {
            try {
              const event = JSON.parse(message) as RealtimeEvent;
              localEmitter.emit('realtime_event', event);
            } catch (err) {
              console.error('Failed to parse Redis event:', err);
            }
          }
        });
      }
    } catch {
      redisPublisher = null;
      redisSubscriber = null;
    }
  }
}

initRedis().catch(console.error);

/**
 * Publishes a real-time event across Redis cluster or local EventEmitter
 */
export async function publishRealtimeEvent(event: Omit<RealtimeEvent, 'timestamp'>): Promise<void> {
  const fullEvent: RealtimeEvent = {
    ...event,
    timestamp: Date.now(),
  };

  if (redisPublisher && redisPublisher.status === 'ready') {
    try {
      await redisPublisher.publish('avtopoisk:realtime', JSON.stringify(fullEvent));
      return;
    } catch (err) {
      console.warn('Redis publish failed, falling back to local emitter:', err);
    }
  }

  localEmitter.emit('realtime_event', fullEvent);
}

/**
 * Subscribes a client listener to real-time events
 */
export function subscribeToRealtimeEvents(listener: (event: RealtimeEvent) => void): () => void {
  localEmitter.on('realtime_event', listener);
  return () => {
    localEmitter.off('realtime_event', listener);
  };
}

export function getRealtimeStats() {
  return {
    activeSseConnections,
    listenerCount: localEmitter.listenerCount('realtime_event'),
    maxSseConnections: MAX_SSE_CONNECTIONS,
  };
}

/**
 * Creates a bounded, leak-free SSE Response whose listener and heartbeat interval
 * are cleaned up idempotently on request abort, stream cancel, or enqueue error.
 */
export function createManagedSseResponse(
  req: NextRequest,
  options: {
    initialPayload: Record<string, unknown>;
    heartbeatMs?: number;
    onEvent: (event: RealtimeEvent) => { type: string; payload: unknown } | null;
  }
): Response {
  if (activeSseConnections >= MAX_SSE_CONNECTIONS) {
    return new Response(
      JSON.stringify({ error: 'REALTIME_BUSY', message: 'Jonli ulanishlar soni chegaraga yetdi. Qayta urinib ko‘ring.' }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': '5',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const encoder = new TextEncoder();
  const heartbeatMs = options.heartbeatMs ?? 20_000;
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      activeSseConnections += 1;
      let cleanedUp = false;
      let pingInterval: ReturnType<typeof setInterval> | undefined;
      let unsubscribe = () => {};

      const safeClose = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        activeSseConnections = Math.max(0, activeSseConnections - 1);
        if (pingInterval) clearInterval(pingInterval);
        unsubscribe();
        req.signal.removeEventListener('abort', safeClose);
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };
      cleanup = safeClose;

      const sendChunk = (chunk: string) => {
        if (cleanedUp) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          safeClose();
          return false;
        }
      };

      sendChunk(`event: connected\ndata: ${JSON.stringify(options.initialPayload)}\n\n`);

      pingInterval = setInterval(() => {
        sendChunk(': ping\n\n');
      }, heartbeatMs);
      pingInterval.unref?.();

      unsubscribe = subscribeToRealtimeEvents((event: RealtimeEvent) => {
        const mapped = options.onEvent(event);
        if (!mapped) return;
        sendChunk(`event: ${mapped.type}\ndata: ${JSON.stringify(mapped.payload)}\n\n`);
      });

      if (req.signal.aborted) {
        safeClose();
        return;
      }
      req.signal.addEventListener('abort', safeClose);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
