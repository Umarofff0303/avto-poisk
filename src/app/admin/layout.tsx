import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole(['ADMIN'], '/admin', '/', '/admin-login');
  return children;
}
