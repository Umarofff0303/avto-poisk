'use client';

import { ArrowUpRight, Clock3, CreditCard, Store, Users } from 'lucide-react';
import type { AdminOverviewData } from './types';

interface AdminOverviewProps {
  data: AdminOverviewData;
  onOpen: (view: string) => void;
  unmatchedCount: number | null;
}

const number = new Intl.NumberFormat('uz-UZ');
const currency = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 });

export function AdminOverview({ data, onOpen, unmatchedCount }: AdminOverviewProps) {
  const metrics = [
    { label: 'Jami e’lonlar', value: number.format(data.listings.total), detail: `${number.format(data.listings.active)} faol`, icon: Store },
    { label: 'Sotuvchi hisoblari', value: number.format(data.sellers), detail: 'Faollik alohida kuzatilmaydi', icon: Users },
    { label: 'Xaridorlar', value: number.format(data.buyers), detail: 'Ro‘yxatdan o‘tgan', icon: Users },
    { label: 'E’lon to‘lovlari', value: `${currency.format(data.listingFeesThisMonthUzs)} so‘m`, detail: 'Joriy oyda', icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="priority-queue" className="rounded-lg border bg-white p-6">
        <h2 id="priority-queue" className="mb-4 text-xl font-semibold">Ish navbati</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[{ label: 'Sotuvchi arizalari', count: data.applicationsPending, view: 'APPLICATIONS' }, { label: 'To‘lov cheklari', count: data.payments.pending, view: 'TOPUPS' }, { label: 'Natijasiz qidiruvlar', count: unmatchedCount, view: 'ANALYTICS' }].map(item => <button key={item.view} type="button" onClick={() => onOpen(item.view)} className="flex min-h-16 items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] p-4 text-left hover:bg-[var(--selected)]"><span className="text-sm">{item.label}</span><strong className="text-2xl tabular-nums">{item.count === null ? '—' : number.format(item.count)}</strong></button>)}
        </div>
      </section>
      <section aria-label="Bozor ko‘rsatkichlari" className="grid grid-cols-1 divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className="flex min-h-28 items-start gap-3 px-4 py-5 first:pl-0">
            <Icon aria-hidden="true" className="mt-1 size-4 shrink-0 text-[var(--muted)]" />
            <div className="min-w-0">
              <p className="text-sm text-[var(--muted)]">{label}</p>
              <p className="mt-2 truncate text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums">{value}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{detail}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section aria-labelledby="market-activity-heading">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 id="market-activity-heading" className="text-base font-semibold">Bozordagi so‘nggi faollik</h2>
            <button type="button" onClick={() => onOpen('LISTINGS')} className="inline-flex min-h-9 items-center gap-1 rounded px-2 text-sm font-medium text-[var(--accent)] hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
              E’lonlarni ko‘rish <ArrowUpRight aria-hidden="true" className="size-4" />
            </button>
          </div>
          {data.recentListings.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {data.recentListings.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--foreground)]">{item.title}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{item.seller}{item.region ? ` · ${item.region}` : ''}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium tabular-nums">{currency.format(item.priceUzs)} so‘m</p>
                    <time className="mt-1 block text-xs text-[var(--muted)]" dateTime={item.createdAt}>
                      {new Intl.DateTimeFormat('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(item.createdAt))}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="py-8 text-sm text-[var(--muted)]">Hozircha e’lonlar mavjud emas.</p>}
        </section>

        <section aria-labelledby="admin-queue-heading">
          <h2 id="admin-queue-heading" className="border-b border-[var(--border)] pb-3 text-base font-semibold">Ko‘rib chiqish navbati</h2>
          <button type="button" onClick={() => onOpen('APPLICATIONS')} className="flex min-h-16 w-full items-center justify-between gap-4 border-b border-[var(--border)] py-4 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
            <span className="flex items-center gap-3"><Clock3 aria-hidden="true" className="size-4 text-amber-700" /><span className="text-sm">Sotuvchi arizalari</span></span>
            <span className="font-semibold tabular-nums">{number.format(data.applicationsPending)}</span>
          </button>
          <button type="button" onClick={() => onOpen('TOPUPS')} className="flex min-h-16 w-full items-center justify-between gap-4 border-b border-[var(--border)] py-4 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
            <span className="flex items-center gap-3"><CreditCard aria-hidden="true" className="size-4 text-[var(--muted)]" /><span className="text-sm">Kutilayotgan to‘lovlar</span></span>
            <span className="font-semibold tabular-nums">{number.format(data.payments.pending)}</span>
          </button>
          <p className="py-3 text-xs text-[var(--muted)]">Tasdiqlangan: {number.format(data.payments.approved)} · Rad etilgan: {number.format(data.payments.rejected)}</p>
        </section>
      </div>
    </div>
  );
}
