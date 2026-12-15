'use client';

import Link from 'next/link';
import { ArrowUpRight, ClipboardList, Plus, RefreshCw, Upload } from 'lucide-react';
import { useSellerDashboard } from './useSellerDashboard';

const money = (amount: number) => `${new Intl.NumberFormat('uz-UZ').format(amount)} so‘m`;

export function SellerDashboard() {
  const { data, loading, error, retry } = useSellerDashboard();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--foreground)]">Bosh sahifa</h1>
          <p className="mt-1 text-sm text-slate-500">E’lonlar, mijoz so‘rovlari va hisob holati.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/seller/import" className="inline-flex h-10 items-center gap-2 rounded border border-[var(--border)] bg-white px-3 text-sm font-medium text-[var(--foreground)] hover:bg-slate-50">
            <Upload size={16} aria-hidden="true" /> Excel yuklash
          </Link>
          <Link href="/seller/listings/new" className="inline-flex h-10 items-center gap-2 rounded bg-[var(--accent)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]">
            <Plus size={17} aria-hidden="true" /> Yangi e’lon
          </Link>
        </div>
      </div>

      {error ? (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded border border-red-200 bg-white px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={retry} className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] px-3 py-1.5 font-medium text-[var(--foreground)]">
            <RefreshCw size={14} aria-hidden="true" /> Qayta yuklash
          </button>
        </div>
      ) : null}

      <section aria-label="Hisob va e’lonlar holati" className="mb-7 grid grid-cols-2 overflow-hidden rounded-xl border border-[var(--border)] bg-white sm:grid-cols-4">
        {[
          { label: 'Faol e’lonlar', value: loading || error ? '—' : String(data?.active ?? 0), href: '/seller/listings?status=ACTIVE' },
          { label: 'Qoralamalar', value: loading || error ? '—' : String(data?.drafts ?? 0), href: '/seller/listings?status=DRAFT' },
          { label: 'Ochiq so‘rovlar', value: loading || error ? '—' : String(data?.requestTotal ?? 0), href: '/seller/requests' },
          { label: 'Hamyon balansi', value: loading || error ? '—' : money(data?.walletBalance ?? 0), href: '/seller/wallet' },
        ].map((item, index) => (
          <Link key={item.label} href={item.href} className={`min-h-[92px] px-4 py-4 hover:bg-slate-50 ${index < 3 ? 'border-b border-[var(--border)] sm:border-b-0 sm:border-r' : ''}`}>
            <span className="text-xs text-slate-500">{item.label}</span>
            <strong className="mt-2 block break-words text-xl sm:text-2xl font-semibold tabular-nums text-[var(--foreground)]">{item.value}</strong>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-[var(--border)] bg-white">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
            <div><h2 className="text-sm font-semibold">Yangi mijoz so‘rovlari</h2><p className="mt-0.5 text-xs text-slate-500">Mos ehtiyot qismlarga yuborilgan so‘rovlar</p></div>
            <Link href="/seller/requests" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">Barchasi <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
          {loading ? <p role="status" className="px-4 py-8 text-center text-sm text-slate-500">Yuklanmoqda…</p> : data?.requests.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {data.requests.slice(0, 5).map((request) => (
                <li key={request.id}>
                  <Link href={`/requests/${request.id}?action=offer`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50">
                    <span className="min-w-0"><strong className="block truncate text-sm font-medium">{request.partName}</strong><span className="mt-1 block truncate text-xs text-slate-500">{request.carBrand} {request.carModel}{request.year ? ` · ${request.year}` : ''}{request.region ? ` · ${request.region}` : ''}</span></span>
                    <span className="shrink-0 text-right text-xs text-slate-500">{request.offersCount} taklif<span className="mt-1 block">{new Date(request.createdAt).toLocaleDateString('uz-UZ')}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <div className="px-4 py-9 text-center text-sm text-slate-500">Hozircha ochiq so‘rov yo‘q.</div>}
        </section>

        <section className="min-w-0 rounded-xl border border-[var(--border)] bg-white">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
            <div><h2 className="text-sm font-semibold">So‘nggi e’lonlar</h2><p className="mt-0.5 text-xs text-slate-500">Narx va mavjudlikni boshqaring</p></div>
            <Link href="/seller/listings" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">Ro‘yxat <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
          {loading ? <p role="status" className="px-4 py-8 text-center text-sm text-slate-500">Yuklanmoqda…</p> : data?.listings.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {data.listings.slice(0, 5).map((listing) => (
                <li key={listing.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="min-w-0"><Link href={listing.status === 'ACTIVE' ? `/listings/${listing.id}` : '/seller/listings'} className="block truncate text-sm font-medium hover:underline">{listing.title}</Link><span className="mt-1 block truncate font-mono text-xs text-slate-500">OEM: {listing.oemNumber || 'Ko‘rsatilmagan'}</span></span>
                  <span className="shrink-0 text-right"><strong className="block text-sm font-semibold tabular-nums">{new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 2 }).format(listing.currency === 'USD' ? listing.priceUsd : listing.priceUzs)} {listing.currency}</strong><span className={`mt-1 block text-xs ${listing.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'}`}>{({ ACTIVE: 'Faol', SOLD: 'Tugadi', INACTIVE: 'Nofaol', REJECTED: 'Rad etilgan', DRAFT: 'Qoralama' } as Record<string, string>)[listing.status] || listing.status}</span></span>
                </li>
              ))}
            </ul>
          ) : <div className="px-4 py-9 text-center text-sm text-slate-500"><p>Hali e’lon qo‘shilmagan.</p><Link href="/seller/listings/new" className="mt-2 inline-flex items-center gap-1 font-semibold text-[var(--accent)]"><Plus size={15} /> E’lon yaratish</Link></div>}
        </section>
      </div>

      {!loading && !!data?.missingImage && <Link href="/seller/listings?missingImage=1" className="mt-5 flex items-center justify-between rounded-xl border border-[var(--border)] p-4 text-sm font-medium hover:bg-slate-50">
        {data.missingImage} ta e’londa rasm yo‘q <span className="flex items-center gap-1 text-[var(--accent)]">Ko‘rish <ArrowUpRight size={16}/></span>
      </Link>}
      {!loading && data && <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><ClipboardList size={14} aria-hidden="true" /> <span>{data.chargeMode === 'FREE' ? 'E’lon joylash bepul' : <>Bepul e’lonlar: {data.freeQuotaUsed} / {data.freeListingLimit} ishlatilgan</>}</span></p>}
    </div>
  );
}
