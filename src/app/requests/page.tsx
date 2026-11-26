'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ChevronRight, Plus, X } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { PartRequestForm } from '@/components/requests/PartRequestForm';
import type { SelectedCar } from '@/components/search/CarSelector';
import { Button } from '@/components/ui/Button';

interface RequestItem {
  id: string;
  partName: string;
  carBrand?: string;
  carModel: string;
  year?: number;
  createdAt: string;
  status?: string;
  offersCount?: number;
}

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Taklif kutilmoqda',
  CLOSED: 'Yopilgan',
  FULFILLED: 'Topildi',
  EXPIRED: 'Muddati tugagan',
};

function RequestsContent() {
  const { status } = useSession();
  const { query, selectedCar, openRequest } = useCatalog();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [retry, setRetry] = useState(0);
  const [hydratedUrlCar, setHydratedUrlCar] = useState<SelectedCar | null>(null);

  const createFlag = searchParams.get('create') === '1';
  const urlQuery = (searchParams.get('q') || '').trim().slice(0, 200);
  const urlModelId = (searchParams.get('modelId') || '').trim();
  const urlYearRaw = Number(searchParams.get('year'));
  const urlYear = Number.isInteger(urlYearRaw) && urlYearRaw >= 1950 && urlYearRaw <= 2100 ? urlYearRaw : undefined;
  const hasBridgeParams = Boolean(createFlag || urlQuery || urlModelId);
  const [composerOpen, setComposerOpen] = useState(hasBridgeParams);

  useEffect(() => {
    if (hasBridgeParams) {
      setComposerOpen(true);
    }
  }, [hasBridgeParams]);

  useEffect(() => {
    if (!urlModelId) {
      setHydratedUrlCar(null);
      return;
    }
    if (selectedCar?.modelId === urlModelId) {
      setHydratedUrlCar(urlYear && !selectedCar.year ? { ...selectedCar, year: urlYear } : selectedCar);
      return;
    }

    const controller = new AbortController();
    fetch(`/api/cars/search?id=${encodeURIComponent(urlModelId)}`, { signal: controller.signal, cache: 'force-cache' })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        const item = data?.item as { id: string; name: string; brandId: string; brand: { id: string; name: string } } | undefined;
        if (!controller.signal.aborted && item) {
          setHydratedUrlCar({
            brandId: item.brand.id,
            brandName: item.brand.name,
            modelId: item.id,
            modelName: item.name,
            year: urlYear,
          });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [urlModelId, urlYear, selectedCar]);

  useEffect(() => {
    if (status === 'loading') return;
    if (status === 'unauthenticated') {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem('avtopoisk_recent_requests') || '[]');
        setItems(
          Array.isArray(saved)
            ? saved.filter((item): item is RequestItem => item && typeof item.id === 'string' && typeof item.partName === 'string')
            : []
        );
      } catch {
        setItems([]);
      }
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/requests?mine=true&limit=20&offset=${page * 20}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'So‘rovlar yuklanmadi.');
        if (!controller.signal.aborted) {
          setItems(data.requests);
          setTotal(data.total);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Xatolik yuz berdi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [status, page, retry]);

  const effectiveInitialQuery = useMemo(() => urlQuery || query, [urlQuery, query]);
  const effectiveInitialCar = useMemo(() => hydratedUrlCar || selectedCar, [hydratedUrlCar, selectedCar]);
  const formKey = `${effectiveInitialQuery}:${effectiveInitialCar?.modelId || ''}:${effectiveInitialCar?.year || ''}`;

  const dismissBridgeComposer = () => {
    setComposerOpen(false);
    if (hasBridgeParams) {
      router.replace('/requests');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">So‘rovlarim</h1>
        <Button onClick={openRequest} className="h-9 px-3">
          <Plus size={15} />Yangi so‘rov
        </Button>
      </div>

      {composerOpen && (
        <section
          aria-labelledby="prefilled-request-title"
          className="mb-5 rounded-md border border-blue-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 id="prefilled-request-title" className="text-base font-bold text-[#1D1D1F]">
                Sotuvchilarga yangi so‘rov yuborish
              </h2>
              <p className="mt-0.5 text-xs text-[#86868B]">
                Qidiruvdagi detal va avtomobil ma’lumotlari avtomatik to‘ldirildi — telefon raqamingizni kiriting.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissBridgeComposer}
              aria-label="So‘rov formasini yopish"
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          </div>
          <PartRequestForm
            key={formKey}
            initialQuery={effectiveInitialQuery}
            initialCar={effectiveInitialCar}
            onSuccess={() => {
              setComposerOpen(false);
              setRetry((v) => v + 1);
            }}
          />
        </section>
      )}

      {status === 'unauthenticated' && (
        <p className="mb-4 rounded border border-gray-300 bg-white p-3 text-xs text-gray-600">
          Bu qurilmada yuborgan so‘rovlaringiz.{' '}
          <Link href="/login?callbackUrl=/requests" className="font-semibold underline">
            Barcha so‘rovlarni ko‘rish uchun kiring.
          </Link>
        </p>
      )}

      {loading ? (
        <p role="status" className="py-8 text-center text-sm text-gray-500">
          Yuklanmoqda…
        </p>
      ) : error ? (
        <div role="alert" className="rounded border border-red-200 bg-white p-4 text-sm">
          <p>{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-2 underline">
            Qayta urinish
          </button>
        </div>
      ) : items.length ? (
        <div className="divide-y divide-gray-200 rounded border border-gray-300 bg-white">
          {items.map((item) => (
            <Link key={item.id} href={`/requests/${encodeURIComponent(item.id)}`} className="flex items-center gap-3 p-4 hover:bg-gray-50">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold">{item.partName}</h2>
                <p className="mt-1 text-xs text-gray-500">
                  {item.carBrand} {item.carModel} {item.year && <span className="font-mono">({item.year})</span>}
                </p>
                <p className="mt-2 text-xs text-gray-500">
                  {item.status ? STATUS_LABELS[item.status] : 'So‘rovni ochish'}
                  {item.offersCount !== undefined && (
                    <span className="ml-3 font-mono tabular-nums">{item.offersCount} taklif</span>
                  )}
                </p>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded border border-gray-300 bg-white p-6 text-center">
          <h2 className="font-semibold">Hali so‘rov qoldirmagansiz</h2>
          <p className="mb-4 mt-2 text-sm text-gray-500">Detal nomi va rasmini yuboring — sotuvchilar narx taklif qiladi.</p>
          <Button onClick={() => setComposerOpen(true)}>So‘rov qoldirish</Button>
        </div>
      )}

      {status === 'authenticated' && total > 20 && (
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((value) => value - 1)} className="text-sm disabled:opacity-30">
            Oldingi
          </button>
          <span className="font-mono text-sm">
            {page + 1} / {Math.ceil(total / 20)}
          </span>
          <button
            type="button"
            disabled={(page + 1) * 20 >= total}
            onClick={() => setPage((value) => value + 1)}
            className="text-sm disabled:opacity-30"
          >
            Keyingi
          </button>
        </div>
      )}
    </div>
  );
}

export default function MyRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-8 text-center text-sm text-gray-500">
          So‘rovlar sahifasi yuklanmoqda…
        </div>
      }
    >
      <RequestsContent />
    </Suspense>
  );
}
