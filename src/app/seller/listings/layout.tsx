import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerListingsLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/listings', '/seller/register');
  return children;
}
