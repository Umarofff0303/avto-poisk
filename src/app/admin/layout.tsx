import type { ReactNode } from 'react';
import { requireRole } from '@/lib/require-role';
import './admin.css';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole(['ADMIN'], '/admin', '/', '/login');
  return children;
}
