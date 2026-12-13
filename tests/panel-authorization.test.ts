import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authMock, redirectMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  redirectMock: vi.fn((path: string): never => {
    throw new Error(`Redirect: ${path}`);
  }),
}));

vi.mock('@/lib/auth', () => ({ auth: authMock }));
vi.mock('next/navigation', () => ({ redirect: redirectMock }));

import AdminLayout from '@/app/admin/layout';
import SellerImportLayout from '@/app/seller/import/layout';
import SellerListingsLayout from '@/app/seller/listings/layout';
import SellerLocationLayout from '@/app/seller/location/layout';
import SellerProfileLayout from '@/app/seller/profile/layout';
import SellerRequestsLayout from '@/app/seller/requests/layout';
import SellerWalletLayout from '@/app/seller/wallet/layout';
import SellerPage from '@/app/seller/page';
import { SellerDashboard } from '@/components/seller/SellerDashboard';
import { requireRole } from '@/lib/require-role';

const sellerLayouts = [
  { path: '/seller/import', layout: SellerImportLayout },
  { path: '/seller/listings', layout: SellerListingsLayout },
  { path: '/seller/location', layout: SellerLocationLayout },
  { path: '/seller/profile', layout: SellerProfileLayout },
  { path: '/seller/requests', layout: SellerRequestsLayout },
  { path: '/seller/wallet', layout: SellerWalletLayout },
];

beforeEach(() => vi.clearAllMocks());

describe('server panel authorization', () => {
  it.each([null, { user: { role: 'ADMIN' } }])('requires an authenticated user ID', async (session) => {
    authMock.mockResolvedValue(session);
    await expect(AdminLayout({ children: 'private content' })).rejects.toThrow('/login?callbackUrl=%2Fadmin');
  });

  it('allows an administrator into the admin panel', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-1', role: 'ADMIN' } });
    await expect(AdminLayout({ children: 'private content' })).resolves.toBe('private content');
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it.each(['BUYER', 'SELLER', undefined])('denies admin access for role %s', async (role) => {
    authMock.mockResolvedValue({ user: { id: 'user-1', role } });
    await expect(AdminLayout({ children: 'private content' })).rejects.toThrow('Redirect: /');
    expect(redirectMock).toHaveBeenCalledWith('/');
  });

  describe.each(sellerLayouts)('$path', ({ path, layout }) => {
    it.each(['ADMIN', 'SELLER'])('allows %s', async (role) => {
      authMock.mockResolvedValue({ user: { id: 'user-1', role } });
      await expect(layout({ children: 'seller content' })).resolves.toBe('seller content');
      expect(redirectMock).not.toHaveBeenCalled();
    });

    it('sends a buyer to the seller application instead of exposing the panel', async () => {
      authMock.mockResolvedValue({ user: { id: 'user-1', role: 'BUYER' } });
      await expect(layout({ children: 'seller content' })).rejects.toThrow('Redirect: /seller/register');
    });

    it('preserves the requested panel when login is required', async () => {
      authMock.mockResolvedValue(null);
      await expect(layout({ children: 'seller content' })).rejects.toThrow(
        `Redirect: /login?callbackUrl=${encodeURIComponent(path)}`,
      );
    });
  });

  it('rechecks the effective role after promotion and demotion', async () => {
    authMock.mockResolvedValueOnce({ user: { id: 'user-1', role: 'BUYER' } });
    await expect(requireRole(['SELLER'], '/seller/listings', '/seller/register')).rejects.toThrow('Redirect: /seller/register');

    authMock.mockResolvedValueOnce({ user: { id: 'user-1', role: 'SELLER' } });
    await expect(requireRole(['SELLER'], '/seller/listings', '/seller/register')).resolves.toMatchObject({ user: { role: 'SELLER' } });

    authMock.mockResolvedValueOnce({ user: { id: 'user-1', role: 'BUYER' } });
    await expect(requireRole(['SELLER'], '/seller/listings', '/seller/register')).rejects.toThrow('Redirect: /seller/register');
    expect(authMock).toHaveBeenCalledTimes(3);
  });

  it.each(['ADMIN', 'SELLER'])('shows the seller dashboard for %s', async (role) => {
    authMock.mockResolvedValue({ user: { id: 'user-1', role } });
    const page = await SellerPage();
    expect(page.type).toBe(SellerDashboard);
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('sends a buyer at the seller root to the application', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-1', role: 'BUYER' } });
    await expect(SellerPage()).rejects.toThrow('Redirect: /seller/register');
  });
});
