import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

const mockLrange = vi.fn();
vi.mock('@/lib/redis', () => ({
  getRedisClient: vi.fn().mockReturnValue({
    lrange: (...args: any[]) => mockLrange(...args),
  }),
}));

import { auth } from '@/lib/auth';

describe('Admin Unmatched Queries Demand Analytics API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin users with 403', async () => {
    (auth as any).mockResolvedValue({ user: { id: 'user_1', role: 'SELLER' } });

    const { GET } = await import('@/app/api/admin/unmatched-queries/route');
    const req = new NextRequest('http://localhost:3000/api/admin/unmatched-queries');
    const res = await GET(req);

    expect(res.status).toBe(403);
  });

  it('aggregates and sorts unmatched search queries by frequency for admin', async () => {
    (auth as any).mockResolvedValue({ user: { id: 'admin_1', role: 'ADMIN' } });

    const now = Date.now();
    mockLrange.mockResolvedValue([
      JSON.stringify({ q: 'Malibu 2 fara', time: now - 5000 }),
      JSON.stringify({ q: 'Cobalt radiator', time: now - 3000 }),
      JSON.stringify({ q: 'Malibu 2 fara', time: now - 1000 }),
      JSON.stringify({ q: 'malibu 2 fara', time: now }),
      JSON.stringify({ q: 'Tracker 2 bamper', time: now - 2000 }),
    ]);

    const { GET } = await import('@/app/api/admin/unmatched-queries/route');
    const req = new NextRequest('http://localhost:3000/api/admin/unmatched-queries');
    const res = await GET(req);

    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.totalUnmatchedCount).toBe(5);
    expect(data.uniqueQueriesCount).toBe(3);
    // 'malibu 2 fara' was searched 3 times
    expect(data.topQueries[0].query).toBe('malibu 2 fara');
    expect(data.topQueries[0].count).toBe(3);
    expect(data.topQueries.length).toBe(3);
  });
});
