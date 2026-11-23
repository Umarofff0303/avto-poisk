import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerProfileLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/profile', '/seller/register');
  return children;
}
