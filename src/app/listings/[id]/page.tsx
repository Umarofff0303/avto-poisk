'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Phone,
  Send,
  MapPin,
  ShieldCheck,
  Tag,
  Car,
  Copy,
  Check,
  AlertCircle,
  Eye,
  Calendar,
  Maximize2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { triggerHaptic } from '@/lib/tma-haptic';

interface ListingDetail {
  id: string;
  title: string;
  normalizedTitle?: string;
  oemNumber?: string;
  category?: string;
  condition: string;
  priceUsd: number;
  priceUzs: number;
  currency: string;
  description?: string;
  images: string[];
  status: string;
  contactClicks: number;
  createdAt: string;
  seller: {
    id: string;
    name: string;
    phone?: string;
    region?: string;
    telegramUsername?: string;
  };
  compatibleModels: {
    id: string;
    name: string;
    brandName: string;
  }[];
}

export default function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: listingId } = use(params);
  const router = useRouter();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOem, setCopiedOem] = useState(false);

  useEffect(() => {
    async function fetchListing() {
      try {
        const res = await fetch(`/api/listings/${listingId}`);
        if (!res.ok) {
          throw new Error('E‘lon topilmadi yoki o‘chirilgan');
        }
        const data = await res.json();
        setListing(data);
      } catch (err: any) {
        setErrorMsg(err.message || 'Xatolik yuz berdi');
      } finally {
        setIsLoading(false);
      }
    }
    fetchListing();
  }, [listingId]);

  const handleContactClick = async (type: 'phone' | 'telegram') => {
    triggerHaptic('success');
    try {
      await fetch(`/api/listings/${listingId}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
    } catch {}

    if (type === 'phone' && listing?.seller.phone) {
      window.location.href = `tel:${listing.seller.phone}`;
    } else if (type === 'telegram' && listing?.seller.telegramUsername) {
      window.open(`https://t.me/${listing.seller.telegramUsername.replace('@', '')}`, '_blank');
    }
  };

  const copyToClipboard = (text: string) => {
    triggerHaptic('selection');
    navigator.clipboard.writeText(text);
    setCopiedOem(true);
    setTimeout(() => setCopiedOem(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
      </div>
    );
  }

  if (errorMsg || !listing) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
          {errorMsg || 'E‘lon topilmadi'}
        </h2>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-teal-300"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Bosh sahifaga qaytish</span>
        </Link>
      </div>
    );
  }

  const conditionBadgeText =
    listing.condition === 'NEW'
      ? 'Yangi'
      : listing.condition === 'USED'
      ? 'Ishlatilgan (B/U)'
      : listing.condition === 'ORIGINAL'
      ? 'Original GM/OEM'
      : 'Dublikat / Analog';

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      {/* Back button */}
      <button
        onClick={() => router.back()}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-400 dark:text-slate-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Ortga</span>
      </button>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Images Column (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onClick={() => {
              if (listing.images && listing.images.length > 0) {
                triggerHaptic('light');
                setIsLightboxOpen(true);
              }
            }}
            className="group relative aspect-4/3 w-full cursor-zoom-in overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
          >
            {listing.images && listing.images.length > 0 ? (
              <Image
                src={listing.images[selectedImageIndex] || listing.images[0]}
                alt={listing.title}
                width={800}
                height={600}
                unoptimized
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-102"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <Car className="h-16 w-16 stroke-1" />
              </div>
            )}
            <span className="absolute left-3 top-3 rounded-md bg-teal-400/90 px-2.5 py-1 text-xs font-semibold text-zinc-950 backdrop-blur-xs">
              {conditionBadgeText}
            </span>
            <span className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity">
              <Maximize2 className="h-3 w-3" /> Kattalashtirish
            </span>
          </div>

          {/* Thumbnails */}
          {listing.images && listing.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {listing.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    triggerHaptic('selection');
                    setSelectedImageIndex(idx);
                  }}
                  className={`relative h-18 w-18 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                    selectedImageIndex === idx
                      ? 'border-teal-400 ring-2 ring-teal-400/30'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={img}
                    alt=""
                    width={80}
                    height={80}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Compatible cars */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Car className="h-4 w-4 text-teal-400" />
                <span>Mos keluvchi avtomobillar</span>
              </h3>
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Aniq moslik
                </span>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                listing.compatibleModels.map((cm) => (
                  <span
                    key={cm.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/20 bg-teal-500/5 px-2.5 py-1 text-xs font-semibold text-teal-300"
                  >
                    <Check className="h-3 w-3 text-teal-400" />
                    <span>{cm.brandName} {cm.name}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">Universal detal — barcha mashinalarga mos</span>
              )}
            </div>
          </div>

          {/* Description */}
          {listing.description && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tavsif
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {listing.description}
              </p>
            </div>
          )}
        </div>

        {/* Info & Seller Column (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {/* Category */}
            {listing.category && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-400 dark:text-teal-300">
                {listing.category}
              </span>
            )}

            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {listing.title}
            </h1>

            {/* OEM Number */}
            {listing.oemNumber && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Tag className="h-3.5 w-3.5 text-slate-400" />
                  <span className="font-mono font-bold">{listing.oemNumber}</span>
                </div>
                <button
                  onClick={() => copyToClipboard(listing.oemNumber!)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-400 hover:underline dark:text-teal-300"
                >
                  {copiedOem ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Nusxa olindi</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Nusxalash</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Price */}
            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs text-slate-500">Narxi:</span>
              <div className="mt-1">
                <PriceDisplay
                  priceUzs={listing.priceUzs}
                  priceUsd={listing.priceUsd}
                  className="text-2xl font-black text-teal-400 dark:text-teal-300"
                />
              </div>
            </div>

            {/* Seller Info */}
            <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-500 dark:bg-teal-800 dark:text-teal-200">
                  {listing.seller.name[0]?.toUpperCase()}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {listing.seller.name}
                  </h4>
                  {listing.seller.region && (
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" />
                      <span>{listing.seller.region}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {listing.seller.phone ? (
                  <button
                    onClick={() => handleContactClick('phone')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Qo‘ng‘iroq</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded-xl bg-slate-200 py-2.5 text-xs font-semibold text-slate-400 dark:bg-slate-800"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Tel yo‘q</span>
                  </button>
                )}

                {listing.seller.telegramUsername ? (
                  <button
                    onClick={() => handleContactClick('telegram')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-600 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Telegram</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded-xl bg-slate-200 py-2.5 text-xs font-semibold text-slate-400 dark:bg-slate-800"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>TG yo‘q</span>
                  </button>
                )}
              </div>
            </div>

            {/* Request part link */}
            <div className="mt-4 rounded-xl border border-teal-50 bg-teal-50/50 p-4 text-center dark:border-teal-800/40 dark:bg-teal-950/20">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Boshqa yoki kerakli ehtiyot qismni topmadingizmi?
              </p>
              <Link
                href="/?request=open"
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-teal-300 transition-colors"
              >
                <span>Qism bo‘yicha so‘rov qoldirish</span>
              </Link>
            </div>

            {/* Meta */}
            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>{new Date(listing.createdAt).toLocaleDateString('uz-UZ')}</span>
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" />
                <span>{listing.contactClicks} aloqa</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox / High-Res Image Modal */}
      {isLightboxOpen && listing.images && listing.images.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4 animate-in fade-in duration-200"
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsLightboxOpen(false);
            }}
            aria-label="Yopish"
            className="absolute top-5 right-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[85vh] max-w-[90vw] overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-2xl"
          >
            <Image
              src={listing.images[selectedImageIndex] || listing.images[0]}
              alt={listing.title}
              width={1400}
              height={1000}
              unoptimized
              className="max-h-[85vh] w-auto object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
