'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Search, Upload, Wallet, X, Car } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { LISTING_CONDITIONS } from '@/lib/catalog';
import type { ListingItem } from '@/components/listings/ListingCard';

interface SellerListing extends ListingItem { currency: 'UZS' | 'USD'; status: string; updatedAt: string }

interface CarBrandCatalog {
  id: string;
  name: string;
  models: Array<{ id: string; name: string }>;
}

function InventoryRow({
  listing,
  catalog,
  onUpdate,
}: {
  listing: SellerListing;
  catalog: CarBrandCatalog[];
  onUpdate: (listing: SellerListing) => void;
}) {
  const { formatPrice } = useCurrency();
  const [editing, setEditing] = useState(false);
  const [selectingModel, setSelectingModel] = useState(false);
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [selectedModelId, setSelectedModelId] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'UZS' | 'USD'>(listing.currency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const editable = listing.status === 'ACTIVE' || listing.status === 'SOLD' || listing.status === 'DRAFT';
  const isDraft = listing.status === 'DRAFT';

  const patch = async (change: {
    price?: number;
    currency?: 'UZS' | 'USD';
    status?: 'ACTIVE' | 'SOLD' | 'DRAFT';
    carModelIds?: string[];
    deliveryAvailable?: boolean;
  }) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch(`/api/seller/listings/${listing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...change, updatedAt: listing.updatedAt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Saqlashda xatolik.');
      onUpdate(data.listing);
      setEditing(false);
      setSelectingModel(false);
      setSaved(data.searchSyncPending ? 'Saqlandi. Qidiruv yangilanishi navbatda.' : 'Saqlandi');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Saqlab bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  };

  const savePrice = (event: FormEvent) => {
    event.preventDefault();
    if (!price.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      setError('Musbat narx kiriting.');
      return;
    }
    void patch({ price: Number(price), currency });
  };

  const activateWithModel = () => {
    if (!selectedModelId) {
      setError('Iltimos, avval avtomobil modelini tanlang.');
      return;
    }
    void patch({ carModelIds: [selectedModelId], status: 'ACTIVE' });
  };

  const activeBrand = catalog.find((b) => b.id === selectedBrandId);

  return (
    <tr className="border-b border-gray-200 align-top last:border-b-0 hover:bg-gray-50/70">
      <td className="w-[35%] min-w-60 px-4 py-3">
        <Link href={`/listings/${listing.id}`} className="text-sm font-medium hover:underline">
          {listing.title}
        </Link>
        <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
          <span className="font-mono tabular-nums">{listing.oemNumber || 'OEM yo‘q'}</span>
          <span>·</span>
          <span>{LISTING_CONDITIONS[listing.condition]?.label}</span>
          {isDraft && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              Model kutilmoqda
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-gray-400">
          {listing.carModels && listing.carModels.length > 0
            ? listing.carModels.join(' · ')
            : 'Avtomobil modeli biriktirilmagan'}
        </p>

        {/* Model Selector for DRAFT / NEEDS_REVIEW listings */}
        {isDraft && (
          <div className="mt-2 rounded border border-amber-200 bg-amber-50/60 p-2 text-xs">
            {selectingModel ? (
              <div className="space-y-2">
                <div className="flex gap-1.5">
                  <select
                    value={selectedBrandId}
                    onChange={(e) => {
                      setSelectedBrandId(e.target.value);
                      setSelectedModelId('');
                    }}
                    className="h-7 flex-1 rounded border border-gray-300 bg-white px-1 text-xs"
                  >
                    <option value="">Brend tanlang...</option>
                    {catalog.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    disabled={!selectedBrandId}
                    className="h-7 flex-1 rounded border border-gray-300 bg-white px-1 text-xs"
                  >
                    <option value="">Model tanlang...</option>
                    {activeBrand?.models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !selectedModelId}
                    onClick={activateWithModel}
                    className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    Faollashtirish
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSelectingModel(false)}
                    className="h-7 px-2 text-xs text-gray-500 hover:text-gray-700"
                  >
                    Bekor qilish
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSelectingModel(true)}
                className="inline-flex items-center gap-1 font-semibold text-amber-900 underline hover:text-amber-700"
              >
                <Car size={13} />
                Model tanlash va faollashtirish
              </button>
            )}
          </div>
        )}
      </td>

      <td className="min-w-64 px-4 py-3">
        {editing ? (
          <form onSubmit={savePrice} className="flex flex-wrap items-center gap-1">
            <input
              aria-label={`${listing.title} narxi`}
              autoFocus
              type="number"
              min="0.01"
              step="0.01"
              max="999999999"
              required
              disabled={busy}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              className="catalog-input !h-8 !w-28 !px-2 font-mono !text-xs tabular-nums"
            />
            <select
              aria-label="Narx valyutasi"
              disabled={busy}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'UZS' | 'USD')}
              className="h-8 rounded border border-gray-300 bg-white px-1 font-mono text-xs"
            >
              <option>UZS</option>
              <option>USD</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              aria-label="Narxni saqlash"
              className="rounded border border-slate-800 bg-slate-800 p-1.5 text-white"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(false)}
              aria-label="Tahrirni bekor qilish"
              className="p-1.5 text-gray-500"
            >
              <X size={15} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={!editable || busy}
            onClick={() => {
              setPrice(String(listing.currency === 'USD' ? listing.priceUsd : listing.priceUzs));
              setCurrency(listing.currency);
              setEditing(true);
              setError('');
            }}
            className="group flex items-center gap-2 rounded border border-transparent px-1 py-1 text-left hover:border-gray-300 hover:bg-white disabled:opacity-50"
          >
            <span className="font-mono text-sm font-semibold tabular-nums">
              {formatPrice(listing.priceUzs, listing.priceUsd)}
            </span>
            {editable && <Pencil size={13} className="text-gray-400 group-hover:text-gray-800" />}
          </button>
        )}
        <p className="mt-1 font-mono text-[10px] tabular-nums text-gray-400">
          {listing.priceUzs.toLocaleString('uz-UZ')} UZS / {listing.priceUsd.toFixed(2)} USD
        </p>
        {error && (
          <p role="alert" className="mt-2 max-w-64 text-xs text-red-700">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="mt-1 text-[10px] text-emerald-700">
            {saved}
          </p>
        )}
      </td>

      <td className="px-4 py-3">
        {isDraft ? (
          <button
            type="button"
            onClick={() => setSelectingModel(true)}
            className="inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            Model kerak
          </button>
        ) : (
          <button
            type="button"
            disabled={!editable || busy || editing}
            onClick={() => void patch({ status: listing.status === 'ACTIVE' ? 'SOLD' : 'ACTIVE' })}
            aria-label={`${listing.title}: ${
              listing.status === 'ACTIVE' ? 'Tugadi deb belgilash' : 'Bor deb belgilash'
            }`}
            className={`inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded border px-3 text-xs font-semibold disabled:opacity-50 ${
              listing.status === 'ACTIVE'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-gray-300 bg-gray-100 text-gray-600'
            }`}
          >
            {busy ? (
              <Loader2 size={13} className="animate-spin" />
            ) : listing.status === 'ACTIVE' ? (
              'Bor'
            ) : listing.status === 'SOLD' ? (
              'Tugadi'
            ) : (
              listing.status
            )}
          </button>
        )}
      </td>

      <td className="px-4 py-3">
        <label className="flex h-8 items-center gap-2 text-xs text-gray-600">
          <input
            type="checkbox"
            disabled={!editable || busy || editing}
            checked={Boolean(listing.deliveryAvailable)}
            onChange={(e) => void patch({ deliveryAvailable: e.target.checked })}
            className="accent-slate-800"
          />
          Viloyatlarga
        </label>
      </td>
    </tr>
  );
}

export default function SellerListingsPage() {
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [catalog, setCatalog] = useState<CarBrandCatalog[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessStatus, setAccessStatus] = useState(200);
  const [retry, setRetry] = useState(0);

  // Fetch car catalog for inline model selection
  useEffect(() => {
    fetch('/api/cars/catalog')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setCatalog(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ q: debounced, status, page: String(page) });
    fetch(`/api/seller/listings?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        setAccessStatus(response.status);
        if (!response.ok) throw new Error(data.message || data.error || 'E’lonlar yuklanmadi.');
        if (!controller.signal.aborted) {
          setListings(data.listings);
          setTotal(data.total);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(failure instanceof Error ? failure.message : 'Xatolik yuz berdi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debounced, status, page, retry]);

  return (
    <div className="catalog-width py-5">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs text-gray-500">Sotuvchi kabineti</p>
          <h1 className="text-xl font-semibold">
            Mening e’lonlarim{' '}
            <span className="font-mono text-sm font-normal text-gray-400">{total}</span>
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
            className="flex h-9 items-center gap-1.5 rounded bg-[#007AFF] px-3 text-xs font-semibold text-white"
          >
            <Plus size={14} />
            E’lon qo‘shish
          </Link>
        </div>
      </div>

      <section aria-label="E’lonlar bo‘yicha ko‘rsatkichlar" className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ['Jami e’lonlar', total],
          ['Faol', listings.filter((item) => item.status === 'ACTIVE').length],
          ['Qoralama', listings.filter((item) => item.status === 'DRAFT').length],
          ['Sahifadagi natija', listings.length],
        ].map(([label, value]) => <div key={label} className="rounded border border-gray-300 bg-white p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{value}</p></div>)}
      </section>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex h-10 min-w-52 flex-1 items-center rounded border border-gray-300 bg-white px-3">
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
          <table className="w-full min-w-[780px] border-collapse text-left">
            <caption className="sr-only">E’lon narxi, mavjudligi va yetkazib berishni tahrirlash</caption>
            <thead className="border-b border-gray-300 bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                {['Detal / OEM', 'Narx — tahrirlash uchun bosing', 'Mavjudlik', 'Yetkazib berish'].map((label) => (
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
                  catalog={catalog}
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

      {!loading && !error && total > 40 && (
        <div className="mt-4 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
            aria-label="Oldingi sahifa"
            className="rounded border border-gray-300 bg-white p-2 disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="font-mono text-xs tabular-nums">
            {page} / {Math.ceil(total / 40)}
          </span>
          <button
            type="button"
            disabled={page * 40 >= total}
            onClick={() => setPage((value) => value + 1)}
            aria-label="Keyingi sahifa"
            className="rounded border border-gray-300 bg-white p-2 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
