import { describe, it, expect, vi, beforeEach } from 'vitest';
import { signGuestToken, verifyGuestToken, appendGuestTokenId, parseGuestTokenIds } from '@/lib/guest-token';
import { NextRequest } from 'next/server';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    partRequest: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/redis', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock('@/lib/realtime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/realtime')>();
  return {
    ...actual,
    subscribeToRealtimeEvents: vi.fn().mockReturnValue(() => {}),
    publishRealtimeEvent: vi.fn().mockResolvedValue(true),
  };
});

import { prisma } from '@/lib/prisma';

describe('Guest Token Architecture & Unauthenticated Flow', () => {
  const reqId1 = 'part_req_guest_111';
  const reqId2 = 'part_req_guest_222';

  it('signs and verifies valid guest token for single and multiple request IDs', () => {
    const token = signGuestToken([reqId1]);
    expect(verifyGuestToken(token, reqId1)).toBe(true);
    expect(verifyGuestToken(token, reqId2)).toBe(false);

    const appended = appendGuestTokenId(token, reqId2);
    expect(verifyGuestToken(appended, reqId1)).toBe(true);
    expect(verifyGuestToken(appended, reqId2)).toBe(true);
    expect(parseGuestTokenIds(appended)).toEqual([reqId1, reqId2]);
  });

  it('rejects tampered or malformed guest tokens', () => {
    const validToken = signGuestToken([reqId1]);
    const tampered = validToken + 'evil';
    expect(verifyGuestToken(tampered, reqId1)).toBe(false);
    expect(verifyGuestToken('invalid.payload', reqId1)).toBe(false);
    expect(verifyGuestToken('', reqId1)).toBe(false);
    expect(verifyGuestToken(null, reqId1)).toBe(false);
  });

  it('allows unauthenticated guest to view their request with buyer phone via guestToken cookie', async () => {
    const { GET } = await import('@/app/api/requests/[id]/route');

    (prisma.partRequest.findUnique as any).mockResolvedValue({
      id: reqId1,
      partName: 'Fara Cobalt',
      buyerId: null, // Created by unauthenticated guest
      buyerPhone: '+998901234567',
      status: 'OPEN',
      offers: [],
      createdAt: new Date(),
    });

    const token = signGuestToken([reqId1]);

    // Request with valid guestToken cookie
    const authorizedReq = new NextRequest(`http://localhost:3000/api/requests/${reqId1}`, {
      headers: { cookie: `guestToken=${token}` },
    });
    const resAuth = await GET(authorizedReq, { params: Promise.resolve({ id: reqId1 }) });
    expect(resAuth.status).toBe(200);
    const dataAuth = await resAuth.json();
    expect(dataAuth.buyerPhone).toBe('+998901234567');

    // Request WITHOUT guestToken cookie
    const unauthorizedReq = new NextRequest(`http://localhost:3000/api/requests/${reqId1}`);
    const resUnauth = await GET(unauthorizedReq, { params: Promise.resolve({ id: reqId1 }) });
    expect(resUnauth.status).toBe(200);
    const dataUnauth = await resUnauth.json();
    expect(dataUnauth.buyerPhone).toBeNull();
  });

  it('allows SSE stream connection for guest holding valid guestToken cookie', async () => {
    const { GET } = await import('@/app/api/requests/[id]/stream/route');

    (prisma.partRequest.findUnique as any).mockResolvedValue({
      id: reqId1,
      partName: 'Fara Cobalt',
      buyerId: null, // Guest created
      status: 'OPEN',
    });

    const token = signGuestToken([reqId1]);
    const req = new NextRequest(`http://localhost:3000/api/requests/${reqId1}/stream`, {
      headers: { cookie: `guestToken=${token}` },
    });

    const res = await GET(req, { params: Promise.resolve({ id: reqId1 }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/event-stream');
  });

  it('rejects SSE stream for guest with guestToken belonging to a different request with 401', async () => {
    const { GET } = await import('@/app/api/requests/[id]/stream/route');

    (prisma.partRequest.findUnique as any).mockResolvedValue({
      id: reqId1,
      partName: 'Fara Cobalt',
      buyerId: null,
      status: 'OPEN',
    });

    const otherToken = signGuestToken(['some_other_req']);
    const req = new NextRequest(`http://localhost:3000/api/requests/${reqId1}/stream`, {
      headers: { cookie: `guestToken=${otherToken}` },
    });

    const res = await GET(req, { params: Promise.resolve({ id: reqId1 }) });
    expect(res.status).toBe(401);
  });
});
