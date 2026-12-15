'use client';
import Link from 'next/link';
import { Plus, Search, Upload, Wallet } from 'lucide-react';
import { InventoryRow } from '@/components/seller/InventoryRow';
import { InventoryPagination } from '@/components/seller/InventoryPagination';
import { useSellerInventory } from '@/components/seller/useSellerInventory';
export default function SellerListingsPage() {
 const { listings, setListings, total, query, setQuery, status, setStatus, page, setPage, loading, error, accessStatus, setRetry } = useSellerInventory();
  return (
    <div className="catalog-width">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            Mening e’lonlarim{' '}
            <span className="tabular-nums text-sm font-normal text-muted">{total}</span>
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Narx ustiga bosing. Qoralamalarga model tanlab faollashtiring.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/seller/wallet"
            className="flex h-9 items-center gap-1.5 rounded border border-gray-300 bg-white px-3 text-xs font-medium"
          >
            <Wallet size={14} />
            Hamyon
          </Link>
          <Link
            href="/seller/import"
            className="flex h-9 items-center gap-1.5 rounded border border-gray-300 bg-white px-3 text-xs font-medium"
          >
            <Upload size={14} />
            Excel yuklash
          </Link>
          <Link
            href="/seller/listings/new"
            className="flex h-9 items-center gap-1.5 rounded bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus size={14} />
            E’lon qo‘shish
          </Link>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="field-group flex h-10 min-w-52 flex-1 items-center rounded border border-gray-300 bg-white px-3">
          <Search size={16} className="text-gray-400" />
          <input
            aria-label="O‘z e’lonlaringizni qidirish"
            placeholder="Detal nomi yoki OEM kodi"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent px-2 text-sm outline-none"
          />
        </div>

        <select
          aria-label="E’lon mavjudligi"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded border border-gray-300 bg-white px-3 text-sm"
        >
          <option value="all">Barcha holatlar</option>
          <option value="ACTIVE">Bor (Faol)</option>
          <option value="SOLD">Tugadi</option>
          <option value="DRAFT">Qoralamalar (Model kerak)</option>
        </select>

        <button
          type="button"
          onClick={() => setRetry((value) => value + 1)}
          className="h-10 rounded border border-gray-300 bg-white px-3 text-sm"
        >
          Yangilash
        </button>
      </div>

      {loading ? (
        <p role="status" className="rounded border border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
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
        <div className="overflow-x-auto rounded border border-gray-300 bg-white">
          <table className="seller-inventory w-full border-collapse text-left">
            <caption className="sr-only">E’lon narxi, mavjudligi va yetkazib berishni tahrirlash</caption>
            <thead className="border-b border-gray-300 bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                {['Detal / OEM / mos avtomobillar', 'Narx', 'Mavjudlik', 'Yetkazib berish'].map((label) => (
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
                  onUpdate={(updated) =>
                    setListings((previous) =>
                      previous.map((item) => (item.id === updated.id ? updated : item))
                    )
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded border border-gray-300 bg-white p-8 text-center">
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
