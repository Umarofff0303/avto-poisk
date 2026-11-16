import { EventEmitter } from 'events';

export type RealtimeEventType =
  | 'PART_REQUEST_CREATED'
  | 'OFFER_SUBMITTED'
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
localEmitter.setMaxListeners(200);

let redisPublisher: any = null;
let redisSubscriber: any = null;

// Initialize Redis if configured
async function initRedis() {
  if (process.env.REDIS_URL && !redisPublisher) {
    try {
      const { createClient } = await import('redis');
      redisPublisher = createClient({ url: process.env.REDIS_URL });
      redisSubscriber = redisPublisher.duplicate();

      await Promise.all([redisPublisher.connect(), redisSubscriber.connect()]);

      await redisSubscriber.subscribe('avtopoisk:realtime', (message: string) => {
        try {
          const event = JSON.parse(message) as RealtimeEvent;
          localEmitter.emit('realtime_event', event);
        } catch (err) {
          console.error('Failed to parse Redis event:', err);
        }
      });

      console.log('[Realtime] Redis Pub/Sub connected successfully');
    } catch (err) {
      console.warn('[Realtime] Redis connection failed, falling back to in-memory EventEmitter:', err);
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

  if (redisPublisher && redisPublisher.isOpen) {
    try {
      await redisPublisher.publish('avtopoisk:realtime', JSON.stringify(fullEvent));
      return;
    } catch (err) {
      console.warn('Redis publish failed, falling back to local emitter:', err);
    }
  }

  // Local fallback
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

