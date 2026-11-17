import { describe, it, expect, vi } from 'vitest';
import { getOrSetCache } from '@/lib/cache';
import { withAuth } from '@/lib/api-auth';
import { NextRequest } from 'next/server';
import { Role } from '@prisma/client';
import * as redisModule from '@/lib/redis';

// Mock auth module
vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

import { auth } from '@/lib/auth';

describe('Part 1: Structure & Architecture Enhancements', () => {
  describe('Redis Cache-Aside Pattern (getOrSetCache)', () => {
    it('should execute fetcher on cache miss and save to Redis', async () => {
      const mockStorage = new Map<string, string>();
      const mockRedis = {
        status: 'ready',
        get: vi.fn().mockImplementation((k: string) => Promise.resolve(mockStorage.get(k) || null)),
        set: vi.fn().mockImplementation((k: string, v: string) => {
          mockStorage.set(k, v);
          return Promise.resolve('OK');
        }),
      };
      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedis as any);

      const fetcher = vi.fn().mockResolvedValue({ brand: 'Chevrolet', modelsCount: 10 });
      const result = await getOrSetCache('test:cache:key', 60, fetcher);

      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ brand: 'Chevrolet', modelsCount: 10 });
      expect(mockRedis.set).toHaveBeenCalled();
    });

    it('should return cached value without executing fetcher on cache hit', async () => {
      const mockStorage = new Map<string, string>();
      mockStorage.set('test:cache:hit', JSON.stringify({ cachedData: 'fast_response' }));

      const mockRedis = {
        status: 'ready',
        get: vi.fn().mockImplementation((k: string) => Promise.resolve(mockStorage.get(k) || null)),
        set: vi.fn(),
      };
      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedis as any);

      const secondFetcher = vi.fn().mockResolvedValue({ cachedData: 'slow_database_response' });
      const cachedResult = await getOrSetCache<{ cachedData: string }>('test:cache:hit', 60, secondFetcher);

      expect(cachedResult).toEqual({ cachedData: 'fast_response' });
      expect(secondFetcher).not.toHaveBeenCalled();
    });

    it('should gracefully fallback to fetcher when Redis throws an error', async () => {
      const failingRedis = {
        status: 'ready',
        get: vi.fn().mockRejectedValue(new Error('Redis connection dropped')),
        set: vi.fn().mockRejectedValue(new Error('Redis connection dropped')),
      };
      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(failingRedis as any);

      const fallbackFetcher = vi.fn().mockResolvedValue(['Cobalt', 'Gentra']);
      const result = await getOrSetCache('test:cache:fail', 60, fallbackFetcher);

      expect(result).toEqual(['Cobalt', 'Gentra']);
      expect(fallbackFetcher).toHaveBeenCalledTimes(1);
    });
  });

  describe('Standardized API Auth Wrapper (withAuth)', () => {
    it('should return 401 Unauthorized when session is missing', async () => {
      vi.mocked(auth).mockResolvedValue(null as any);

      const handler = vi.fn();
      const protectedHandler = withAuth(handler);
      const req = new NextRequest('http://localhost:3000/api/test');

      const response = await protectedHandler(req);
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.error).toBe('UNAUTHORIZED');
      expect(handler).not.toHaveBeenCalled();
    });

    it('should return 403 Forbidden when user does not have required role', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'usr-buyer-1', email: 'buyer@test.uz', role: Role.BUYER },
      } as any);

      const handler = vi.fn();
      const adminOnlyHandler = withAuth(handler, { allowedRoles: [Role.ADMIN] });
      const req = new NextRequest('http://localhost:3000/api/admin/secret');

      const response = await adminOnlyHandler(req);
      expect(response.status).toBe(403);

      const json = await response.json();
      expect(json.error).toBe('FORBIDDEN');
      expect(handler).not.toHaveBeenCalled();
    });

    it('should pass authenticated user and context when authorized', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'usr-admin-1', email: 'admin@avtopoisk.uz', role: Role.ADMIN },
      } as any);

      const handler = vi.fn().mockImplementation((_req, ctx) => {
        return new Response(JSON.stringify({ ok: true, userId: ctx.user.id }), { status: 200 });
      });

      const adminHandler = withAuth(handler, { allowedRoles: [Role.ADMIN] });
      const req = new NextRequest('http://localhost:3000/api/admin/dashboard');

      const response = await adminHandler(req);
      expect(response.status).toBe(200);
      expect(handler).toHaveBeenCalledTimes(1);

      const json = await response.json();
      expect(json.userId).toBe('usr-admin-1');
    });
  });
});
