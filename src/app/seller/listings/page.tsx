'use client';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { ImageOff, Plus, RefreshCw, Search, Upload, Wallet } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { InventoryRow } from '@/components/seller/InventoryRow';
import { InventoryPagination } from '@/components/seller/InventoryPagination';
import { useSellerInventory } from '@/components/seller/useSellerInventory';
export default function SellerListingsPage() {
 const { missingImage, setMissingImage, listings, updateRow, refreshRows, total, query, setQuery, status, setStatus, page, setPage, loading, error, accessStatus, setRetry } = useSellerInventory();
  return (
    <div className="seller-stock">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          E’lonlar
          <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium tabular-nums text-gray-600">{total}</span>
        </h1>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Link href="/seller/wallet" aria-label="Hamyon" title="Hamyon" className="stock-wide grid size-11 place-items-center rounded-lg text-gray-600 hover:bg-gray-100">
            <Wallet size={18}/>
          </Link>
          <Link href="/seller/import" aria-label="Excel yuklash" title="Excel yuklash" className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 hover:bg-gray-50">
            <Upload size={16}/><span className="stock-wide">Excel yuklash</span>
          </Link>
          <Link href="/seller/listings/new" aria-label="E’lon qo‘shish" className="flex h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-3 font-semibold text-white hover:bg-[var(--accent-hover)]">
            <Plus size={17}/><span>Qo‘shish</span>
          </Link>
        </div>
      </div>
      <div className="mb-4 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          <Input type="search" aria-label="O‘z e’lonlaringizni qidirish" placeholder="Detal yoki OEM kodi"
            value={query} onChange={e => setQuery(e.target.value)} className="pl-10"/>
        </div>
        <Button variant={missingImage ? 'primary' : 'secondary'} aria-label="Rasmsiz" title="Rasmsiz e’lonlar" aria-pressed={missingImage}
          className="px-3" onClick={() => { setMissingImage(!missingImage); setPage(1); }}>
          <ImageOff size={16}/><span className="stock-wide">Rasmsiz</span>
        </Button>
        <Button variant="secondary" aria-label="Yangilash" title="Yangilash" className="w-11 px-0" disabled={loading}
          onClick={() => setRetry(value => value + 1)}><RefreshCw size={16}/></Button>
      </div>
      <div role="group" aria-label="E’lon holati" className="stock-tabs mb-4 flex gap-6 border-b border-gray-200">
        {[['all','Barchasi'],['ACTIVE','Faol'],['SOLD','Tugagan'],['DRAFT','Qoralama']].map(([key,label]) =>
          <Button key={key} variant="ghost" aria-pressed={status === key} onClick={() => { setStatus(key); setPage(1); }}
            className="rounded-none border-0 border-b-2 px-0 font-medium hover:bg-transparent aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--accent)]">
            {label}
          </Button>)}
      </div>

      {loading ? (
        <p role="status" className="rounded-lg border border-[var(--border)] bg-white p-8 text-center text-sm text-gray-500">
          E’lonlar yuklanmoqda…
        </p>
      ) : error ? (
        <div role="alert" className="rounded border border-red-200 bg-white p-5">
          <p className="text-sm">{error}</p>
          {accessStatus === 401 ? (
            <Link href="/login?callbackUrl=/seller/listings" className="mt-2 inline-block text-sm underline">
              Tizimga kirish
            </Link>
          ) : accessStatus === 403 ? (
            <Link href="/seller/register" className="mt-2 inline-block text-sm underline">
              Sotuvchi bo‘lish uchun ariza berish
            </Link>
          ) : (
            <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-2 text-sm underline">
              Qayta urinish
            </button>
          )}
        </div>
      ) : listings.length ? (
        <div className="stock-list rounded-xl border border-gray-200 bg-white">
          <table className="seller-inventory w-full border-collapse text-left">
            <caption className="sr-only">E’lon narxi, mavjudligi va yetkazib berishni tahrirlash</caption>
            <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                {['Mahsulot', 'Narx', 'Qoldiq (dona)', 'Yetkazish', 'Amal'].map((label) => (
                  <th key={label} scope="col" className="px-4 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => (
                <InventoryRow
                  key={listing.id}
                  listing={listing}
                  onUpdate={updateRow}
                  onDelete={refreshRows}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--border)] bg-white p-8 text-center">
          <p className="text-sm text-gray-500">
            {query ? 'Mos e’lon topilmadi.' : 'Bu ro‘yxatda hali e’lon yo‘q.'}
          </p>
          <Link href="/seller/listings/new" className="mt-3 inline-block text-sm font-semibold underline">
            E’lon qo‘shish
          </Link>
        </div>
      )}

      {!loading && !error && total > 40 && <InventoryPagination page={page} total={total} setPage={setPage} />}

    </div>
  );
}
