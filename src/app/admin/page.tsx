import { Suspense } from 'react';
import { AdminWorkspace } from '@/components/admin/AdminWorkspace';

export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return <Suspense fallback={<div className="min-h-[calc(100dvh-56px)] bg-white p-8 text-sm text-slate-500">Boshqaruv paneli yuklanmoqda…</div>}><AdminWorkspace /></Suspense>;
}
