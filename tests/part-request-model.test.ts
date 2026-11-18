import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/requests/route';

const catalogLookup = vi.hoisted(() => vi.fn());
vi.mock('@/lib/prisma', () => ({ prisma: { carModel: { findUnique: catalogLookup } } }));
vi.mock('@/lib/auth', () => ({ auth: async () => null }));
vi.mock('@/lib/redis', () => ({ checkRateLimit: async () => ({ allowed: true }) }));
vi.mock('@/lib/realtime', () => ({ publishRealtimeEvent: vi.fn() }));
vi.mock('@/lib/telegram-bot', () => ({ notifySellersAboutPartRequest: vi.fn() }));

function submit(carModelId: string | null | undefined) {
  return POST(new NextRequest('http://localhost/api/requests', {
    method: 'POST',
    body: JSON.stringify({ partName: 'Fara', buyerPhone: '+998900000000', carModelId }),
  }));
}

beforeEach(() => catalogLookup.mockReset());

it.each([undefined, null, '', '   '])('rejects a missing or blank model ID (%j) before querying Prisma', async id => {
  const response = await submit(id);
  expect(response.status).toBe(400);
  expect((await response.json()).details.fieldErrors.carModelId).toContain('Model tanlanishi shart');
  expect(catalogLookup).not.toHaveBeenCalled();
});

it('checks a supplied ID against the catalog before accepting the request', async () => {
  catalogLookup.mockResolvedValue(null);
  const response = await submit('unknown-model');
  expect(catalogLookup).toHaveBeenCalledWith({ where: { id: 'unknown-model' }, include: { brand: true } });
  expect(response.status).toBe(400);
  expect((await response.json()).error).toBe('INVALID_MODEL');
});
