import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerWalletLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/wallet', '/seller/register');
  return children;
}
