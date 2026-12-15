'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Copy, Plus, Send, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { BuyerPartImagePlaceholder } from '@/components/buyer/BuyerPartImagePlaceholder';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { usePartList, type SavedPart } from '@/context/PartListContext';
import { PartListIcon } from '@/components/listings/PartListIcon';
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

function conditionLabel(condition: string, origin?: string | null) {
  const quality = condition === 'USED' ? 'Ishlatilgan' : condition === 'NEW' ? 'Yangi' : '';
  const partOrigin = origin || (condition === 'ORIGINAL' || condition === 'ANALOG' ? condition : null);
  const source = partOrigin === 'ORIGINAL' ? 'Original' : partOrigin === 'ANALOG' ? 'Analog' : '';
  return [quality, source].filter(Boolean).join(' · ') || 'Holati ko‘rsatilmagan';
}

function formatCartTotal(
  totals: ReturnType<typeof calculatePartsListTotals>,
  currency: 'UZS' | 'USD'
) {
  if (currency === 'UZS') {
    return totals.pricedUzsCount > 0 ? `${formatSpaceGroupedNumber(totals.totalUzs)} so'm` : 'Kelishiladi';
  }
  return totals.pricedUsdCount > 0 ? `$${totals.totalUsd.toFixed(2)}` : 'Kelishiladi';
}

const sharedPartSchema = z.object({
  id: z.string(), title: z.string(), category: z.string().nullish(), oemNumber: z.string().nullish(),
  condition: z.string().default('NEW'), priceUzs: z.coerce.number().default(0), priceUsd: z.coerce.number().default(0),
  origin: z.enum(['ORIGINAL', 'ANALOG']).nullable().optional(),
  images: z.array(z.string()).default([]), carModels: z.array(z.string()).default([]),
});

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
      .then(async response => {
        if (!response.ok) return null;
        const result = z.object({ listings: z.array(z.unknown()) }).safeParse(await response.json());
        return result.success ? result.data.listings : null;
      })
      .then((listings) => {
        if (!controller.signal.aborted && listings) {
          setSharedParts(listings.flatMap((item: unknown) => {
            const result = sharedPartSchema.safeParse(item);
            return result.success ? [result.data] : [];
          }));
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
        ? `${added} ta detal savatga qo‘shildi`
        : 'Bu detallar allaqachon savatchada'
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
      title: 'AvtoPoisk — Savatcha',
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
      toast.success('Detallar ro‘yxati nusxalandi');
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

  const totalText = formatCartTotal(totals, currency);

  const negotiableCount = currency === 'UZS' ? totals.negotiableUzsCount : totals.negotiableUsdCount;
  const pricedCount = currency === 'UZS' ? totals.pricedUzsCount : totals.pricedUsdCount;

  return (
    <main className="min-h-[calc(100dvh-60px)] bg-[#F5F6F8] px-4 py-6 pb-24 text-slate-900 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/catalog" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft size={17} aria-hidden="true" />Katalogga qaytish
        </Link>

        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded border border-[var(--border)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <PartListIcon kind="list" size={24} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                {viewingSharedLink ? 'Ulashilgan savatcha' : 'AvtoPoisk'}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Savatcha</h1>
              <p className="mt-1 text-sm text-slate-600">
                {viewingSharedLink
                  ? 'Ulashilgan savatchadagi detallarni ko‘ring yoki o‘z savatchangizga qo‘shing.'
                  : 'Savatga qo‘shilgan ehtiyot qismlar va umumiy narx.'}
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
                <Plus size={14} aria-hidden="true" />Savatga qo‘shish
              </button>
            )}
            {!viewingSharedLink && items.length > 0 && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={14} aria-hidden="true" />Savatchani tozalash
              </button>
            )}
          </div>
        </header>

        {!isBusy && displayedItems.length > 0 && (
          <section
            aria-label="Savatcha umumiy summasi va ulashish"
            className="mb-5 flex flex-col justify-between gap-4 rounded-md border border-[#E2E5EA] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
          >
            <div>
              <p className="text-xs font-medium text-[#667085]">
                Jami {displayedItems.length} ta detal
                {negotiableCount > 0 && pricedCount > 0 ? ` (+${negotiableCount} ta kelishiladi)` : ''}
              </p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-[#182230]">
                {totalText}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShareLink}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E2E5EA] bg-white px-3 text-xs font-semibold text-[#182230] hover:border-[#CBD1DA] hover:bg-slate-50"
              >
                <Share2 size={14} className="text-[var(--accent)]" aria-hidden="true" />
                <span>Havola ulashish</span>
              </button>
              <button
                type="button"
                onClick={handleCopyListText}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E2E5EA] bg-white px-3 text-xs font-semibold text-[#182230] hover:border-[#CBD1DA] hover:bg-slate-50"
              >
                <Copy size={14} className="text-[#667085]" aria-hidden="true" />
                <span>Usta uchun nusxalash</span>
              </button>
              <button
                type="button"
                onClick={handleSendToTelegram}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E2E5EA] bg-white px-3 text-xs font-semibold text-[var(--accent)] hover:border-[#CBD1DA] hover:bg-slate-50"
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
            Savatcha yuklanmoqda…
          </div>
        ) : displayedItems.length === 0 ? (
          <section className="rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#F5F6F8] text-[#164E63]">
              <PartListIcon kind="list" size={28} />
            </div>
            <h2 className="mt-3 text-base font-bold">Savatchangiz bo‘sh</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-600">
              {viewingSharedLink
                ? 'Ulashilgan savatchadagi e’lonlar topilmadi yoki sotuvdan olib tashlangan.'
                : 'Katalogdan kerakli detallarni savatga qo‘shing.'}
            </p>
            <Link
              href="/catalog"
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded border border-[var(--accent)] bg-[var(--accent)] px-4 text-sm font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
            >
              Katalogni ko‘rish
            </Link>
          </section>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {displayedItems.map((part) => (
              <article key={part.id} className="flex min-w-0 flex-col overflow-hidden rounded border border-[#E2E5EA] bg-white">
                <Link href={`/listings/${encodeURIComponent(part.id)}`} aria-label={`${part.title} tafsilotlarini ko‘rish`} className="relative block aspect-[4/3] bg-[#F0F2F5]">
                  {part.images[0] ? <Image src={part.images[0]} alt={part.title} fill sizes="(max-width: 639px) 48vw, 30vw" className={part.images[0].toLowerCase().endsWith('.svg') ? 'object-contain p-2' : 'object-cover'} unoptimized={requiresUnoptimizedImage(part.images[0])} /> : <BuyerPartImagePlaceholder />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col p-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#667085]"><span className="truncate">{part.category || 'Ehtiyot qism'}</span><span className="shrink-0">{conditionLabel(part.condition, part.origin)}</span></div>
                  <Link href={`/listings/${encodeURIComponent(part.id)}`} className="mt-1 line-clamp-2 min-h-10 text-sm font-medium leading-5 text-[#182230] hover:text-[#0A1F44]">{part.title}</Link>
                  {part.oemNumber && <p className="mt-1 truncate font-mono text-[11px] font-medium text-[#667085]">OEM: {part.oemNumber}</p>}
                  {part.carModels?.length ? <p className="mt-1 truncate text-[11px] text-[#667085]">Mos: {part.carModels.slice(0, 2).join(', ')}</p> : null}
                  <PriceDisplay priceUzs={part.priceUzs} priceUsd={part.priceUsd} showSecondary monospace={false} className="mt-2 text-base font-bold text-[#182230]" secondaryClassName="ml-1 text-[10px] text-[#667085]" />
                  {!viewingSharedLink && <button type="button" onClick={() => remove(part.id)} aria-label={`${part.title} savatdan olib tashlash`} className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded border border-[#E4E7EC] text-xs font-medium text-[#586573] hover:bg-[#F7F8FA]"><Trash2 size={14} />Olib tashlash</button>}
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
        <main className="min-h-[calc(100dvh-60px)] bg-[#F5F6F8] px-4 py-8 text-center text-sm text-slate-500">
          Savatcha yuklanmoqda…
        </main>
      }
    >
      <PartsListContent />
    </Suspense>
  );
}
