import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function SellerImportLayout({ children }: { children: ReactNode }) {
  await requireRole(['SELLER', 'ADMIN'], '/seller/import', '/seller/register');
  return children;
}
