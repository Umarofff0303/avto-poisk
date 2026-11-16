import { describe, it, expect } from 'vitest';
import { publishRealtimeEvent, subscribeToRealtimeEvents, RealtimeEvent } from '@/lib/realtime';

describe('Real-Time SSE & Redis Pub/Sub Event System', () => {
  it('delivers PART_REQUEST_CREATED event to subscribed listeners', async () => {
    let receivedEvent: RealtimeEvent | null = null;

    const unsubscribe = subscribeToRealtimeEvents((event) => {
      if (event.type === 'PART_REQUEST_CREATED') {
        receivedEvent = event;
      }
    });

    await publishRealtimeEvent({
      type: 'PART_REQUEST_CREATED',
      targetRoles: ['SELLER'],
      targetBrands: ['Chevrolet'],
      payload: {
        requestId: 'req-123',
        partName: 'Old bamper',
        carBrand: 'Chevrolet',
        carModel: 'Cobalt',
      },
    });

    // Wait briefly for local event loop cycle
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(receivedEvent).not.toBeNull();
    expect(receivedEvent?.type).toBe('PART_REQUEST_CREATED');
    expect(receivedEvent?.payload.partName).toBe('Old bamper');
    expect(receivedEvent?.targetBrands).toContain('Chevrolet');

    unsubscribe();
  });

  it('delivers OFFER_SUBMITTED event to targeted buyer', async () => {
    let receivedEvent: RealtimeEvent | null = null;

    const unsubscribe = subscribeToRealtimeEvents((event) => {
      if (event.type === 'OFFER_SUBMITTED') {
        receivedEvent = event;
      }
    });

    await publishRealtimeEvent({
      type: 'OFFER_SUBMITTED',
      targetUserIds: ['buyer-user-456'],
      payload: {
        requestId: 'req-123',
        offer: {
          id: 'offer-789',
          priceUzs: 350000,
          sellerName: 'Sergeli Seller',
        },
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(receivedEvent).not.toBeNull();
    expect(receivedEvent?.targetUserIds).toContain('buyer-user-456');
    expect(receivedEvent?.payload.offer.priceUzs).toBe(350000);

    unsubscribe();
  });

  it('unsubscribing removes listener and prevents memory leaks', async () => {
    let callCount = 0;

    const unsubscribe = subscribeToRealtimeEvents(() => {
      callCount++;
    });

    await publishRealtimeEvent({
      type: 'NEW_NOTIFICATION',
      payload: { msg: 'Test 1' },
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(callCount).toBe(1);

    // Unsubscribe
    unsubscribe();

    await publishRealtimeEvent({
      type: 'NEW_NOTIFICATION',
      payload: { msg: 'Test 2' },
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
    // Should still be 1
    expect(callCount).toBe(1);
  });
});

