import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    sellerReview: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/redis', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

describe('Seller Reviews & Physical Store Location API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sellerId = 'seller_sergeli_101';
  const buyerId = 'buyer_user_202';

  const mockSeller = {
    id: sellerId,
    name: 'Dilshod Zapchast',
    storeName: 'Original Sergeli GM',
    marketAddress: 'Sergeli bozori, 5-qator, 22-do‘kon',
    region: 'Toshkent shahar',
    isVerified: true,
    role: 'SELLER',
  };

  const mockReviews = [
    {
      id: 'rev_1',
      rating: 5,
      comment: 'Baraka topsinlar, zapchast original chiqdi!',
      buyerName: 'Jamshid',
      createdAt: new Date(),
      buyer: { id: 'b_1', name: 'Jamshid', image: null },
    },
    {
      id: 'rev_2',
      rating: 4,
      comment: 'Yaxshi xizmat, narxi ham ma’qul.',
      buyerName: 'Akmal',
      createdAt: new Date(),
      buyer: { id: 'b_2', name: 'Akmal', image: null },
    },
  ];

  it('calculates average rating and returns seller physical market address on GET', async () => {
    (prisma.user.findUnique as any).mockResolvedValue(mockSeller);
    (prisma.sellerReview.findMany as any).mockResolvedValue(mockReviews);

    const { GET } = await import('@/app/api/sellers/[id]/reviews/route');
    const req = new NextRequest(`http://localhost:3000/api/sellers/${sellerId}/reviews`);
    const res = await GET(req, { params: Promise.resolve({ id: sellerId }) });

    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.seller.storeName).toBe('Original Sergeli GM');
    expect(data.seller.marketAddress).toBe('Sergeli bozori, 5-qator, 22-do‘kon');
    expect(data.seller.isVerified).toBe(true);
    expect(data.totalReviews).toBe(2);
    expect(data.averageRating).toBe(4.5); // (5 + 4) / 2 = 4.5
  });

  it('returns 404 on GET if seller does not exist or is not a seller', async () => {
    (prisma.user.findUnique as any).mockResolvedValue(null);

    const { GET } = await import('@/app/api/sellers/[id]/reviews/route');
    const req = new NextRequest(`http://localhost:3000/api/sellers/${sellerId}/reviews`);
    const res = await GET(req, { params: Promise.resolve({ id: sellerId }) });

    expect(res.status).toBe(404);
  });

  it('prevents seller from writing a review to themselves on POST', async () => {
    (auth as any).mockResolvedValue({ user: { id: sellerId } });

    const { POST } = await import('@/app/api/sellers/[id]/reviews/route');
    const req = new NextRequest(`http://localhost:3000/api/sellers/${sellerId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating: 5, comment: 'Zo‘r sotuvchi ekanman' }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: sellerId }) });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('o‘ziga sharh qoldira olmaydi');
  });

  it('allows buyer to post rating (1-5) and persists review on POST', async () => {
    (auth as any).mockResolvedValue({ user: { id: buyerId, name: 'Sardor' } });
    (prisma.user.findUnique as any).mockResolvedValue(mockSeller);
    (prisma.sellerReview.create as any).mockResolvedValue({
      id: 'rev_new',
      sellerId,
      buyerId,
      rating: 5,
      comment: 'Tezda yetkazib berdilar',
      buyerName: 'Sardor',
    });

    const { POST } = await import('@/app/api/sellers/[id]/reviews/route');
    const req = new NextRequest(`http://localhost:3000/api/sellers/${sellerId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating: 5, comment: 'Tezda yetkazib berdilar' }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: sellerId }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(prisma.sellerReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sellerId,
          buyerId,
          rating: 5,
          comment: 'Tezda yetkazib berdilar',
        }),
      })
    );
  });
});
