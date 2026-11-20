import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { authMock, configFindUnique, configCreate } = vi.hoisted(() => ({
  authMock: vi.fn(),
  configFindUnique: vi.fn(),
  configCreate: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ auth: authMock }));
vi.mock('@/lib/prisma', () => ({
  prisma: { systemConfig: { findUnique: configFindUnique, create: configCreate } },
}));

import { GET as getAdminConfig } from '@/app/api/admin/config/route';

describe('Admin API role enforcement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects a Seller session before touching admin data', async () => {
    authMock.mockResolvedValue({ user: { id: 'seller-1', role: 'SELLER' } });
    const response = await getAdminConfig();
    expect(response.status).toBe(403);
    expect(configFindUnique).not.toHaveBeenCalled();
    expect(configCreate).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests', async () => {
    authMock.mockResolvedValue(null);
    const response = await getAdminConfig();
    expect(response.status).toBe(403);
    expect(configFindUnique).not.toHaveBeenCalled();
  });

  it('allows only the Admin role to reach admin data', async () => {
    authMock.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });
    configFindUnique.mockResolvedValue({
      chargeMode: 'FREE', freeListingLimit: 20, fixedFeeAmount: 5000, percentageRate: 2,
      usdToUzsRate: 12800, manualOverride: false, adminCardNumber: 'masked', adminCardName: 'admin',
    });
    const response = await getAdminConfig();
    expect(response.status).toBe(200);
    expect(configFindUnique).toHaveBeenCalledOnce();
  });
});
