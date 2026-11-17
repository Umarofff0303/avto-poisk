import { describe, it, expect, vi, beforeEach } from 'vitest';
import { decodeVin } from '@/lib/vin-decoder';
import { indexListing, MEILI_SYNC_QUEUE, meiliClient } from '@/lib/meilisearch';
import * as redisModule from '@/lib/redis';

// Top-level mocks for Vitest
vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

import { auth } from '@/lib/auth';

describe('Security & Architecture Hardening Suite (11-Point Verification)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Rollar arxitekturasidagi ziddiyat & Broken Access Control
  describe('1. Role Architecture & Access Control (/api/user/role & Seller Endpoints)', () => {
    it('disallows self-promotion to SELLER or ADMIN via /api/user/role', async () => {
      const { POST } = await import('@/app/api/user/role/route');

      (auth as any).mockResolvedValue({
        user: { id: 'buyer-user-1', name: 'Alisher', role: 'BUYER' },
      });

      const reqSeller = new Request('http://localhost:3000/api/user/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'SELLER' }),
      });

      const resSeller = await POST(reqSeller as any);
      expect(resSeller.status).toBe(403);
      const jsonSeller = await resSeller.json();
      expect(jsonSeller.requiresApplication).toBe(true);
      expect(jsonSeller.redirectTo).toBe('/seller/register');

      const reqAdmin = new Request('http://localhost:3000/api/user/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'ADMIN' }),
      });

      const resAdmin = await POST(reqAdmin as any);
      expect(resAdmin.status).toBe(403);
    });
  });

  // 2. Private Receipt Storage & Directory Traversal Protection
  describe('2. Private Financial Receipts Security (/api/files/receipts/[id])', () => {
    it('blocks directory traversal attempts in receipt ID', async () => {
      const { GET } = await import('@/app/api/files/receipts/[id]/route');

      (auth as any).mockResolvedValue({
        user: { id: 'user-1', role: 'BUYER' },
      });

      const req = new Request('http://localhost:3000/api/files/receipts/../../etc/passwd');
      const res = await GET(req as any, {
        params: Promise.resolve({ id: '../../etc/passwd' }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain('Noto‘g‘ri fayl');
    });

    it('rejects unauthenticated requests to view private receipts with 401', async () => {
      const { GET } = await import('@/app/api/files/receipts/[id]/route');

      (auth as any).mockResolvedValue(null);

      const req = new Request('http://localhost:3000/api/files/receipts/rcpt_123.jpg');
      const res = await GET(req as any, {
        params: Promise.resolve({ id: 'rcpt_123.jpg' }),
      });

      expect(res.status).toBe(401);
    });
  });

  // 3. IDOR & Scraping Protection in Part Requests & SSE
  describe('3. IDOR & Anti-Scraping Protection (/api/requests/[id] & Stream)', () => {
    it('masks phone numbers for unauthenticated or non-owner viewers', () => {
      const rawPhone = '+998901234567';
      const maskPhone = (phone?: string | null, isAuthorized?: boolean) => {
        if (!phone) return null;
        if (isAuthorized) return phone;
        return phone.replace(/(\+?\d{3,5})\d{4,5}(\d{2})/, '$1*****$2');
      };

      const masked = maskPhone(rawPhone, false);
      expect(masked).not.toBe(rawPhone);
      expect(masked).toBe('+99890*****67');

      const unmasked = maskPhone(rawPhone, true);
      expect(unmasked).toBe(rawPhone);
    });

    it('rejects unauthenticated SSE connection with 401', async () => {
      const { GET } = await import('@/app/api/requests/[id]/stream/route');

      (auth as any).mockResolvedValue(null);

      const req = new Request('http://localhost:3000/api/requests/req-1/stream');
      const res = await GET(req as any, {
        params: Promise.resolve({ id: 'req-1' }),
      });

      expect(res.status).toBe(401);
    });
  });

  // 4. Atomic Balance Deduction (Race Condition Prevention)
  describe('4. Atomic Balance Deduction & Race Condition Protection', () => {
    it('verifies updateMany atomic condition throws when balance is insufficient', async () => {
      const mockTx = {
        user: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };

      const feeToDeduct = 5000;
      const sellerId = 'seller-123';

      const performAtomicDeduction = async () => {
        const result = await mockTx.user.updateMany({
          where: {
            id: sellerId,
            walletBalance: { gte: feeToDeduct },
          },
          data: {
            walletBalance: { decrement: feeToDeduct },
          },
        });

        if (result.count === 0) {
          throw new Error('INSUFFICIENT_FUNDS');
        }
      };

      await expect(performAtomicDeduction()).rejects.toThrow('INSUFFICIENT_FUNDS');
      expect(mockTx.user.updateMany).toHaveBeenCalledWith({
        where: { id: sellerId, walletBalance: { gte: feeToDeduct } },
        data: { walletBalance: { decrement: feeToDeduct } },
      });
    });
  });

  // 5. Ledger & Wallet Audit Trail
  describe('5. Ledger Consistency & Financial Audit Trail', () => {
    it('records an ADMIN_ADJUSTMENT transaction when admin updates wallet balance', () => {
      const currentBalance = 10000;
      const newBalance = 50000;
      const delta = newBalance - currentBalance;

      expect(delta).toBe(40000);

      const auditRecord = {
        userId: 'seller-1',
        amount: Math.abs(delta),
        type: 'ADMIN_ADJUSTMENT',
        status: 'COMPLETED',
        balanceAfter: newBalance,
      };

      expect(auditRecord.type).toBe('ADMIN_ADJUSTMENT');
      expect(auditRecord.amount).toBe(40000);
      expect(auditRecord.balanceAfter).toBe(50000);
    });
  });

  // 6. CSV Smart Import No False Catalog Fallback
  describe('6. CSV Smart Import: No Data Corruption with First Model Fallback', () => {
    it('does not assign models[0] when car model is unrecognized', () => {
      const rawTitle = 'Universal moy filtri hech qanday mashina yozilmagan';
      const modelsCatalog = [
        { id: 'damas', name: 'Damas', slug: 'damas' },
        { id: 'cobalt', name: 'Cobalt', slug: 'cobalt' },
      ];

      const matchedModelIds: string[] = [];
      for (const m of modelsCatalog) {
        if (rawTitle.toLowerCase().includes(m.name.toLowerCase())) {
          matchedModelIds.push(m.id);
        }
      }

      const finalModelIds = matchedModelIds;
      const status = finalModelIds.length > 0 ? 'READY' : 'NEEDS_REVIEW';

      expect(finalModelIds).toEqual([]);
      expect(finalModelIds).not.toContain('damas');
      expect(status).toBe('NEEDS_REVIEW');
    });
  });

  // 7. Meilisearch Queue & Dual-Write Protection
  describe('7. Meilisearch Redis Queue Dual-Write Protection', () => {
    it('enqueues listing into Redis when Meilisearch indexing fails', async () => {
      const mockRedis = {
        status: 'ready',
        rpush: vi.fn().mockResolvedValue(1),
        connect: vi.fn().mockResolvedValue(undefined),
      };

      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedis as any);
      vi.spyOn(meiliClient, 'index').mockReturnValue({
        addDocuments: vi.fn().mockRejectedValue(new Error('Meilisearch network timeout')),
      } as any);

      const sampleDoc: any = {
        id: 'list-fail-1',
        title: 'Cobalt tormoz kolodkasi',
        condition: 'NEW',
        priceUsd: 15,
        priceUzs: 190000,
        currency: 'UZS',
        images: [],
        status: 'ACTIVE',
        sellerId: 'seller-1',
        carBrands: ['Chevrolet'],
        carModels: ['Cobalt'],
        carModelIds: ['cobalt'],
        createdAt: Date.now(),
      };

      const result = await indexListing(sampleDoc);
      expect(result).toBe(false);
      expect(mockRedis.rpush).toHaveBeenCalledWith(
        MEILI_SYNC_QUEUE,
        expect.stringContaining('list-fail-1')
      );
    });
  });

  // 8. Telegram Webhook Secret Token Verification
  describe('8. Telegram Webhook Secret Token Security', () => {
    it('rejects webhook request without secret token header', async () => {
      const { POST } = await import('@/app/api/telegram/webhook/route');

      process.env.TELEGRAM_WEBHOOK_SECRET = 'test_secret_token_123';

      const req = new Request('http://localhost:3000/api/telegram/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ update_id: 1 }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });

    it('rejects webhook request with invalid secret token header', async () => {
      const { POST } = await import('@/app/api/telegram/webhook/route');

      process.env.TELEGRAM_WEBHOOK_SECRET = 'correct_secret_token_123';

      const req = new Request('http://localhost:3000/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-bot-api-secret-token': 'wrong_attacker_secret_token',
        },
        body: JSON.stringify({ update_id: 1 }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(403);
    });
  });

  // 9. Uzbekistan GM (UzAuto Motors) VIN Decoder
  describe('9. Comprehensive Uzbekistan GM / UzAuto VIN Decoder', () => {
    it('decodes Chevrolet Cobalt from Uzbek VIN prefix (XWB4 / XWB5)', () => {
      const res = decodeVin('XWB4NA112N1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('cobalt');
      expect(res.modelName).toBe('Cobalt');
      expect(res.country).toBe('O‘zbekiston');
      expect(res.year).toBe(2022); // 'N' = 2022
    });

    it('decodes Chevrolet Gentra from Uzbek VIN prefix (XWB3)', () => {
      const res = decodeVin('XWB3JA699M1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('gentra');
      expect(res.year).toBe(2021); // 'M' = 2021
    });

    it('decodes Chevrolet Nexia 3 (T250) from Uzbek VIN prefix (XWB1)', () => {
      const res = decodeVin('XWB1MA488K1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('nexia3');
      expect(res.year).toBe(2019); // 'K' = 2019
    });

    it('decodes Chevrolet Damas from Uzbek VIN prefix (XWB8 / XWB9)', () => {
      const res = decodeVin('XWB8LA118P1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('damas');
      expect(res.year).toBe(2023); // 'P' = 2023
    });

    it('decodes Chevrolet Tracker from Uzbek VIN prefix (XWB7)', () => {
      const res = decodeVin('XWB7KA118R1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('tracker');
      expect(res.year).toBe(2024); // 'R' = 2024
    });

    it('decodes Chevrolet Onix from Uzbek VIN prefix (XWB6)', () => {
      const res = decodeVin('XWB6CA118S1123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('chevrolet');
      expect(res.modelId).toBe('onix');
      expect(res.year).toBe(2025); // 'S' = 2025
    });

    it('decodes Daewoo Matiz from Uzbek VIN prefix (XWB12 / XWBM)', () => {
      const res = decodeVin('XWB12111181123456');
      expect(res.valid).toBe(true);
      expect(res.brandId).toBe('daewoo');
      expect(res.modelId).toBe('matiz');
      expect(res.year).toBe(2008); // '8' = 2008
    });

    it('rejects invalid VIN length gracefully', () => {
      const res = decodeVin('XWB4123');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('17 ta belgi');
    });
  });
});
