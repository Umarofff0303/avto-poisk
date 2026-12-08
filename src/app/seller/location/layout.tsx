import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerLocationLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/location', '/seller/register');
  return children;
}
