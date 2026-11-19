import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    partRequest: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    requestOffer: {
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn().mockImplementation((callbacks) => Promise.all(callbacks)),
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/redis', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock('@/lib/realtime', () => ({
  publishRealtimeEvent: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/telegram-bot', () => ({
  notifySellerOfferAccepted: vi.fn().mockResolvedValue(undefined),
}));

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { publishRealtimeEvent } from '@/lib/realtime';
import { notifySellerOfferAccepted } from '@/lib/telegram-bot';
import { signGuestToken } from '@/lib/guest-token';

describe('Deal Closing Flow — Accept Offer API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const requestId = 'req_deal_123';
  const offerId = 'offer_win_456';
  const sellerId = 'seller_789';
  const buyerId = 'buyer_001';

  const mockPartRequest = {
    id: requestId,
    buyerId,
    buyerPhone: '+998901234567',
    partName: 'Old bamper Cobalt',
    status: 'OPEN',
    buyer: { id: buyerId, name: 'Baxtiyor', phone: '+998901234567' },
    carModel: { name: 'Cobalt', brand: { name: 'Chevrolet' } },
    offers: [
      {
        id: offerId,
        sellerId,
        priceUzs: 450000,
        priceUsd: 35.15,
        condition: 'NEW',
        isAccepted: false,
        seller: {
          id: sellerId,
          name: 'Sergeli Do‘koni',
          telegramId: BigInt(987654321),
        },
      },
    ],
  };

  it('rejects unauthenticated user without guest token or ownership', async () => {
    (auth as any).mockResolvedValue(null);
    (prisma.partRequest.findUnique as any).mockResolvedValue(mockPartRequest);

    const { POST } = await import('@/app/api/requests/[id]/accept/route');
    const req = new NextRequest(`http://localhost:3000/api/requests/${requestId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ offerId }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(403);
  });

  it('rejects non-owner user attempting to accept offer', async () => {
    (auth as any).mockResolvedValue({ user: { id: 'other_user_999', role: 'BUYER' } });
    (prisma.partRequest.findUnique as any).mockResolvedValue(mockPartRequest);

    const { POST } = await import('@/app/api/requests/[id]/accept/route');
    const req = new NextRequest(`http://localhost:3000/api/requests/${requestId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ offerId }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(403);
  });

  it('rejects accepting an offer when request is already FULFILLED', async () => {
    (auth as any).mockResolvedValue({ user: { id: buyerId, role: 'BUYER' } });
    (prisma.partRequest.findUnique as any).mockResolvedValue({
      ...mockPartRequest,
      status: 'FULFILLED',
    });

    const { POST } = await import('@/app/api/requests/[id]/accept/route');
    const req = new NextRequest(`http://localhost:3000/api/requests/${requestId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ offerId }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('allaqachon yopilgan');
  });

  it('successfully accepts offer by logged-in buyer, marks FULFILLED, publishes SSE and notifies winning seller', async () => {
    (auth as any).mockResolvedValue({ user: { id: buyerId, role: 'BUYER' } });
    (prisma.partRequest.findUnique as any).mockResolvedValue(mockPartRequest);

    const { POST } = await import('@/app/api/requests/[id]/accept/route');
    const req = new NextRequest(`http://localhost:3000/api/requests/${requestId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ offerId }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);

    // Verify transaction was called
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(publishRealtimeEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'OFFER_ACCEPTED',
        payload: expect.objectContaining({
          requestId,
          acceptedOfferId: offerId,
        }),
      })
    );

    // Verify Telegram celebration notification
    expect(notifySellerOfferAccepted).toHaveBeenCalledWith(
      expect.objectContaining({
        sellerTelegramId: BigInt(987654321),
        requestId,
        partName: 'Old bamper Cobalt',
        priceUzs: 450000,
        buyerPhone: '+998901234567',
      })
    );
  });

  it('allows unauthenticated guest owning request via guestToken to accept offer', async () => {
    (auth as any).mockResolvedValue(null);
    const guestReq = {
      ...mockPartRequest,
      buyerId: null,
      buyer: null,
    };
    (prisma.partRequest.findUnique as any).mockResolvedValue(guestReq);

    const token = signGuestToken([requestId]);
    const { POST } = await import('@/app/api/requests/[id]/accept/route');
    const req = new NextRequest(`http://localhost:3000/api/requests/${requestId}/accept`, {
      method: 'POST',
      headers: {
        cookie: `guestToken=${token}`,
      },
      body: JSON.stringify({ offerId }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });
});
