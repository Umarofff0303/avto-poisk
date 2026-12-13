import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerRequestsLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/requests', '/seller/register');
  return children;
}
