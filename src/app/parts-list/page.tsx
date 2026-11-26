'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CarFront, Copy, Plus, Send, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { PartShapeIcon } from '@/components/listings/PartShapeIcon';
import { PartImagePlaceholder } from '@/components/listings/PartImagePlaceholder';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { usePartList, type SavedPart } from '@/context/PartListContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useCatalog } from '@/context/CatalogContext';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';
import { buildRequestBridgeHref } from '@/lib/catalog-url-state';
import { formatSpaceGroupedNumber } from '@/lib/format-price';
import {
  buildBulkRequestQueryFromParts,
  buildPartsListExportText,
  buildPartsListSharePath,
  calculatePartsListTotals,
  parseSharedPartIds,
} from '@/lib/parts-list-share';

function conditionLabel(condition: string) {
  if (condition === 'USED') return 'Ishlatilgan';
  if (condition === 'ORIGINAL') return 'Original';
  if (condition === 'ANALOG') return 'Analog';
  return 'Yangi';
}

function PartsListContent() {
  const { items, ready, add, remove, clear } = usePartList();
  const { currency } = useCurrency();
  const { selectedCar } = useCatalog();
  const isTma = useIsTelegram();
  const searchParams = useSearchParams();
  const sharedIds = useMemo(() => parseSharedPartIds(searchParams.get('ids')), [searchParams]);

  const [sharedParts, setSharedParts] = useState<SavedPart[]>([]);
  const [loadingShared, setLoadingShared] = useState(false);

  useEffect(() => {
    if (!sharedIds.length) {
      setSharedParts([]);
      return;
    }
    const controller = new AbortController();
    setLoadingShared(true);
    fetch(`/api/listings?ids=${encodeURIComponent(sharedIds.join(','))}`, { signal: controller.signal })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.listings)) {
          setSharedParts(
            data.listings.map((item: any) => ({
              id: item.id,
              title: item.title,
              category: item.category ?? null,
              oemNumber: item.oemNumber ?? null,
              condition: item.condition || 'NEW',
              priceUzs: Number(item.priceUzs) || 0,
              priceUsd: Number(item.priceUsd) || 0,
              images: Array.isArray(item.images) ? item.images : [],
              carModels: Array.isArray(item.carModels) ? item.carModels : [],
            }))
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingShared(false);
      });

    return () => controller.abort();
  }, [sharedIds]);

  const viewingSharedLink = sharedIds.length > 0;
  const displayedItems = viewingSharedLink ? sharedParts : items;
  const isBusy = viewingSharedLink ? loadingShared : !ready;

  const totals = useMemo(() => calculatePartsListTotals(displayedItems), [displayedItems]);
  const sharePath = useMemo(() => buildPartsListSharePath(displayedItems.map((i) => i.id)), [displayedItems]);

  const handleSaveSharedToMine = () => {
    let added = 0;
    for (const part of sharedParts) {
      if (!items.some((existing) => existing.id === part.id)) {
        add(part);
        added += 1;
      }
    }
    toast.success(
      added > 0
        ? `${added} ta detal shaxsiy ro‘yxatingizga saqlandi`
        : 'Barcha detallar allaqachon ro‘yxatingizda bor'
    );
  };

  const getShareUrl = () => {
    if (typeof window === 'undefined') return sharePath;
    return `${window.location.origin}${sharePath}`;
  };

  const handleShareLink = async () => {
    const shareUrl = getShareUrl();
    const shareText = buildPartsListExportText(displayedItems, currency);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'AvtoPoisk — Avto ehtiyot qismlar ro‘yxati',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard when native share cancels or isn't permitted in WebView.
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Ro‘yxat havolasi nusxalandi');
    } catch {
      toast.error('Havolani nusxalab bo‘lmadi');
    }
  };

  const handleCopyListText = async () => {
    const text = buildPartsListExportText(displayedItems, currency, getShareUrl());
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Usta va Telegram uchun ro‘yxat matni nusxalandi');
    } catch {
      toast.error('Matnni nusxalab bo‘lmadi');
    }
  };

  const handleSendToTelegram = () => {
    const shareUrl = getShareUrl();
    const shareText = buildPartsListExportText(displayedItems, currency);
    const tgShareLink = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
    const app = isTma ? telegramWebApp() : null;
    if (app?.openTelegramLink) {
      app.openTelegramLink(tgShareLink);
    } else {
      window.open(tgShareLink, '_blank', 'noopener,noreferrer');
    }
  };

  const bulkRequestHref = useMemo(
    () =>
      buildRequestBridgeHref({
        q: buildBulkRequestQueryFromParts(displayedItems),
        modelId: selectedCar?.modelId,
        year: selectedCar?.year,
      }),
    [displayedItems, selectedCar?.modelId, selectedCar?.year]
  );

  const totalText = currency === 'UZS'
    ? totals.pricedUzsCount > 0
      ? `${formatSpaceGroupedNumber(totals.totalUzs)} so'm`
      : 'Kelishiladi'
    : totals.pricedUsdCount > 0
    ? `$${totals.totalUsd.toFixed(2)}`
    : 'Kelishiladi';

  const negotiableCount = currency === 'UZS' ? totals.negotiableUzsCount : totals.negotiableUsdCount;
  const pricedCount = currency === 'UZS' ? totals.pricedUzsCount : totals.pricedUsdCount;

  return (
    <main className="min-h-[calc(100dvh-60px)] bg-[#F4F5F7] px-4 py-6 pb-24 text-slate-900 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/#catalog-results" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft size={17} aria-hidden="true" />Katalogga qaytish
        </Link>

        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded border border-[var(--accent)]/25 bg-[var(--accent-soft)] text-[var(--accent)]">
              <CarFront size={22} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                {viewingSharedLink ? 'Ulashilgan ro‘yxat' : 'AvtoPoisk'}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Avto ehtiyot qismlar ro‘yxati</h1>
              <p className="mt-1 text-sm text-slate-600">
                {viewingSharedLink
                  ? 'Ushbu ro‘yxat havola orqali yuborilgan. Umumiy summani ko‘rishingiz yoki o‘zingizga saqlashingiz mumkin.'
                  : 'Keyin ko‘rish, usta bilan bo‘lishish yoki sotuvchilarga birga so‘rov yuborish uchun saqlangan detallar.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewingSharedLink && sharedParts.length > 0 && (
              <button
                type="button"
                onClick={handleSaveSharedToMine}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-3 text-xs font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
              >
                <Plus size={14} aria-hidden="true" />Mening ro‘yxatimga qo‘shish
              </button>
            )}
            {!viewingSharedLink && items.length > 0 && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={14} aria-hidden="true" />Ro‘yxatni tozalash
              </button>
            )}
          </div>
        </header>

        {!isBusy && displayedItems.length > 0 && (
          <section
            aria-label="Ro‘yxat umumiy summasi va ulashish"
            className="mb-5 flex flex-col justify-between gap-4 rounded-md border border-[#E5E5EA] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
          >
            <div>
              <p className="text-xs font-medium text-[#86868B]">
                Jami {displayedItems.length} ta detal
                {negotiableCount > 0 && pricedCount > 0 ? ` (+${negotiableCount} ta kelishiladi)` : ''}
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight tabular-nums text-[#1D1D1F]">
                {totalText}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShareLink}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E5E5EA] bg-white px-3 text-xs font-semibold text-[#1D1D1F] hover:border-[#D1D1D6] hover:bg-slate-50"
              >
                <Share2 size={14} className="text-[var(--accent)]" aria-hidden="true" />
                <span>Havola ulashish</span>
              </button>
              <button
                type="button"
                onClick={handleCopyListText}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E5E5EA] bg-white px-3 text-xs font-semibold text-[#1D1D1F] hover:border-[#D1D1D6] hover:bg-slate-50"
              >
                <Copy size={14} className="text-[#86868B]" aria-hidden="true" />
                <span>Usta uchun nusxalash</span>
              </button>
              <button
                type="button"
                onClick={handleSendToTelegram}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E5E5EA] bg-white px-3 text-xs font-semibold text-[var(--accent)] hover:border-[#D1D1D6] hover:bg-slate-50"
              >
                <Send size={14} aria-hidden="true" />
                <span>Telegram</span>
              </button>
              <Link
                href={bulkRequestHref}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-3.5 text-xs font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
              >
                <Send size={14} aria-hidden="true" />
                <span>Sotuvchilarga yuborish</span>
              </Link>
            </div>
          </section>
        )}

        {isBusy ? (
          <div className="rounded-md border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Ro‘yxat yuklanmoqda…
          </div>
        ) : displayedItems.length === 0 ? (
          <section className="rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
            <CarFront className="mx-auto h-10 w-10 text-slate-300" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold">Avto ro‘yxat hozircha bo‘sh</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-600">
              {viewingSharedLink
                ? 'Ulashilgan ro‘yxatdagi e’lonlar topilmadi yoki sotuvdan olib tashlangan.'
                : 'Katalogdagi detal kartochkasidan “Avto ro‘yxatga qo‘shish” tugmasini bosing. Tanlovlaringiz shu qurilmada saqlanadi.'}
            </p>
            <Link
              href="/#catalog-results"
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded border border-[var(--accent)] bg-[var(--accent)] px-4 text-sm font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
            >
              Katalogni ko‘rish
            </Link>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {displayedItems.map((part) => (
              <article key={part.id} className="flex min-w-0 flex-col justify-between rounded-md border border-slate-200 bg-white p-3 hover:border-slate-300">
                <div>
                  <div className="flex gap-3">
                    <Link
                      href={`/listings/${part.id}`}
                      aria-label={`${part.title} tafsilotlarini ko‘rish`}
                      className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded border border-slate-200 bg-[#F5F5F7] text-slate-400"
                    >
                      {part.images[0] ? (
                        <Image
                          src={part.images[0]}
                          alt={part.title}
                          fill
                          sizes="80px"
                          className={part.images[0].toLowerCase().endsWith('.svg') ? 'object-contain p-1' : 'object-cover'}
                          unoptimized={requiresUnoptimizedImage(part.images[0])}
                        />
                      ) : (
                        <PartImagePlaceholder category={part.category} title={part.title} size="sm" />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                        <PartShapeIcon category={part.category} title={part.title} size={13} className="text-[var(--accent)]" />
                        <span className="truncate">{part.category || 'Ehtiyot qism'}</span>
                        <span className="ml-auto shrink-0 rounded-sm border border-slate-200 px-1.5 py-0.5">
                          {conditionLabel(part.condition)}
                        </span>
                      </div>
                      <Link href={`/listings/${part.id}`} className="line-clamp-2 text-sm font-bold leading-5 text-slate-900 hover:text-[var(--accent)]">
                        {part.title}
                      </Link>
                      {part.oemNumber && <p className="mt-1 font-mono text-[10px] font-semibold tabular-nums text-slate-600">OEM: {part.oemNumber}</p>}
                    </div>
                  </div>
                  {part.carModels?.length ? <p className="mt-2 truncate text-[11px] text-slate-600">Mos: {part.carModels.slice(0, 3).join(', ')}</p> : null}
                </div>
                <div className="mt-2 flex items-end justify-between gap-2 border-t border-slate-100 pt-2">
                  <PriceDisplay
                    priceUzs={part.priceUzs}
                    priceUsd={part.priceUsd}
                    showSecondary
                    className="font-mono text-base font-bold tabular-nums text-slate-900"
                    secondaryClassName="ml-1 font-mono text-[10px] tabular-nums text-slate-500"
                  />
                  {!viewingSharedLink && (
                    <button
                      type="button"
                      onClick={() => remove(part.id)}
                      aria-label={`${part.title} ro‘yxatdan olib tashlash`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded border border-slate-300 bg-white text-slate-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default function PartsListPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-[calc(100dvh-60px)] bg-[#F4F5F7] px-4 py-8 text-center text-sm text-slate-500">
          Avto ro‘yxat yuklanmoqda…
        </main>
      }
    >
      <PartsListContent />
    </Suspense>
  );
}
