'use client';

import { ArrowUpRight, ClipboardCheck, CreditCard, Search, Store, Users } from 'lucide-react';
import type { AdminOverviewData } from './types';

interface AdminOverviewProps {
  data: AdminOverviewData | null;
  onOpen: (view: string) => void;
  unmatchedCount: number | null;
  pendingApplications: number | null;
  pendingPayments: number | null;
  fitmentCount: number | null;
  loading: boolean;
}

const number = new Intl.NumberFormat('uz-UZ');
const currency = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 });

export function AdminOverview({ data, onOpen, unmatchedCount, pendingApplications, pendingPayments, fitmentCount, loading }: AdminOverviewProps) {
  const priorities = [
    { label: 'Sotuvchi arizalari', count: pendingApplications, view: 'APPLICATIONS', icon: Store },
    { label: 'To‘lov cheklari', count: pendingPayments, view: 'TOPUPS', icon: CreditCard },
    { label: 'Natijasiz qidiruvlar', count: unmatchedCount, view: 'ANALYTICS', icon: Search },
    { label: 'Moderatsiya navbati', count: fitmentCount, view: 'CATALOG', icon: ClipboardCheck },
  ];
  const knownPriorities = priorities.filter((item) => item.count !== null);
  const orderedPriorities = [...priorities].sort((left, right) => Number(right.count || 0) - Number(left.count || 0));
  const allClear = knownPriorities.length === priorities.length && knownPriorities.every((item) => item.count === 0);
  const metrics = data ? [
    { label: 'Jami e’lonlar', value: number.format(data.listings.total), detail: `${number.format(data.listings.active)} faol`, icon: Store },
    { label: 'Sotuvchilar', value: number.format(data.sellers), detail: 'Platformadagi hisoblar', icon: Users },
    { label: 'Xaridorlar', value: number.format(data.buyers), detail: 'Ro‘yxatdan o‘tgan', icon: Users },
    { label: 'E’lon to‘lovlari', value: `${currency.format(data.listingFeesThisMonthUzs)} so‘m`, detail: 'Joriy oyda', icon: CreditCard },
  ] : [];

  return <div className="space-y-6">
    <section aria-labelledby="priority-queue" className="overflow-hidden rounded-lg border border-[var(--border)] bg-white">
      <div className="flex items-center justify-between border-b border-[var(--divider)] px-4 py-3 sm:px-5">
        <h2 id="priority-queue" className="text-base font-semibold">Ish navbati</h2>
        <span className="text-xs text-[var(--muted)]">Ko‘rib chiqish kerak</span>
      </div>
      {loading && !knownPriorities.length ? <div role="status" className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">{priorities.map((item) => <div key={item.view} className="h-8 animate-pulse rounded bg-[var(--surface-muted)]" />)}<span className="sr-only">Navbat yuklanmoqda…</span></div> : allClear ? <p className="px-5 py-4 text-sm text-[var(--muted)]">Hozircha ko‘rib chiqiladigan ish yo‘q.</p> : <div className="grid sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-[var(--divider)]">
        {orderedPriorities.map(({ label, count, view, icon: Icon }) => <button key={view} type="button" onClick={() => onOpen(view)} className="flex min-h-16 items-center gap-3 border-b border-[var(--divider)] px-4 py-3 text-left transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:px-5 xl:border-b-0">
          <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--muted)]" />
          <span className="min-w-0 flex-1 text-sm text-[var(--secondary)]">{label}</span>
          <strong className="text-lg font-semibold tabular-nums text-[var(--foreground)]">{count === null ? '—' : number.format(count)}</strong>
        </button>)}
      </div>}
    </section>

    {data ? <section aria-label="Bozor ko‘rsatkichlari" className="grid overflow-hidden rounded-lg border border-[var(--border)] bg-white sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map(({ label, value, detail, icon: Icon }, index) => <div key={label} className={`flex min-h-28 items-start gap-3 px-4 py-5 sm:px-5 ${index > 0 ? 'border-t border-[var(--divider)] sm:border-l' : ''} ${index > 1 ? 'lg:border-t-0' : ''}`}>
        <Icon aria-hidden="true" className="mt-1 size-4 shrink-0 text-[var(--muted)]" />
        <div className="min-w-0"><p className="text-sm text-[var(--secondary)]">{label}</p><p className="mt-2 truncate text-[28px] font-semibold leading-9 tracking-tight text-[var(--foreground)] tabular-nums">{value}</p><p className="mt-1 text-xs text-[var(--muted)]">{detail}</p></div>
      </div>)}
    </section> : loading ? <div role="status" aria-label="Ko‘rsatkichlar yuklanmoqda" className="grid gap-px overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--divider)] sm:grid-cols-2 lg:grid-cols-4">{['Jami e’lonlar', 'Sotuvchilar', 'Xaridorlar', 'E’lon to‘lovlari'].map((label) => <div key={label} className="min-h-28 bg-white p-5"><div className="h-4 w-24 animate-pulse rounded bg-[var(--surface-muted)]" /><div className="mt-3 h-8 w-32 animate-pulse rounded bg-[var(--surface-muted)]" /><span className="sr-only">{label}</span></div>)}</div> : null}

    <section aria-labelledby="market-activity-heading" className="overflow-hidden rounded-lg border border-[var(--border)] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] px-4 py-3 sm:px-5">
        <div><h2 id="market-activity-heading" className="text-base font-semibold">So‘nggi e’lonlar</h2><p className="mt-1 text-xs text-[var(--muted)]">Platformaga yaqinda qo‘shilgan detallar</p></div>
        <button type="button" onClick={() => onOpen('LISTINGS')} className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm font-medium text-[var(--accent)] hover:bg-[var(--selected)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">E’lonlarni boshqarish <ArrowUpRight aria-hidden="true" className="size-4" /></button>
      </div>
      {data?.recentListings.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[680px] text-left text-sm">
        <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted)]"><tr><th scope="col" className="px-4 py-3 sm:px-5">E’lon</th><th scope="col" className="px-4 py-3">Sotuvchi</th><th scope="col" className="px-4 py-3">Hudud</th><th scope="col" className="px-4 py-3 text-right">Narx</th><th scope="col" className="px-4 py-3">Sana</th></tr></thead>
        <tbody className="divide-y divide-[var(--divider)]">{data.recentListings.map((item) => <tr key={item.id} className="hover:bg-[var(--surface-muted)]"><td className="max-w-80 px-4 py-3 font-medium text-[var(--foreground)] sm:px-5"><span className="block truncate">{item.title}</span></td><td className="max-w-56 truncate px-4 py-3 text-[var(--secondary)]">{item.seller}</td><td className="max-w-52 truncate px-4 py-3 text-[var(--muted)]">{item.region || '—'}</td><td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums">{currency.format(item.priceUzs)} so‘m</td><td className="whitespace-nowrap px-4 py-3 text-[var(--muted)]">{new Intl.DateTimeFormat('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(item.createdAt))}</td></tr>)}</tbody>
      </table></div> : loading && !data ? <div role="status" aria-label="E’lonlar yuklanmoqda" className="space-y-3 p-5">{[0, 1, 2, 3].map((row) => <div key={row} className="h-8 animate-pulse rounded bg-[var(--surface-muted)]" />)}</div> : <p className="px-5 py-8 text-sm text-[var(--muted)]">{data ? 'Hozircha e’lonlar mavjud emas.' : 'E’lonlar ma’lumoti hozircha mavjud emas.'}</p>}
    </section>
  </div>;
}
