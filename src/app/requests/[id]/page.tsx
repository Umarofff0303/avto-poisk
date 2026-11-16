'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, use } from 'react';
import { useSearchParams } from 'next/navigation';
import { Car, Clock, MapPin, Phone, Send, ShieldCheck, Tag, Star, AlertCircle, PlusCircle } from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';

interface OfferItem {
  id: string;
  priceUzs: number;
  priceUsd: number;
  condition: string;
  comment?: string | null;
  deliveryDays?: number;
  sellerName: string;
  sellerPhone?: string | null;
  sellerTelegram?: string | null;
  sellerRegion?: string | null;
  createdAt: string;
}

interface RequestDetails {
  id: string;
  partName: string;
  carBrand: string;
  carModel: string;
  year?: number | null;
  condition?: string | null;
  region?: string | null;
  description?: string | null;
  images: string[];
  status: string;
  createdAt: string;
  offers: OfferItem[];
}

export default function LivePartRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: requestId } = use(params);
  const searchParams = useSearchParams();
  const isOfferAction = searchParams.get('action') === 'offer';

  const [requestData, setRequestData] = useState<RequestDetails | null>(null);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false);

  // Seller offer form states
  const [offerPrice, setOfferPrice] = useState('');
  const [offerCurrency, setOfferCurrency] = useState<'UZS' | 'USD'>('UZS');
  const [offerCondition, setOfferCondition] = useState('NEW');
  const [offerComment, setOfferComment] = useState('');
  const [offerSuccess, setOfferSuccess] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  // 1. Initial Load of Request & Existing Offers
  useEffect(() => {
    async function fetchRequest() {
      try {
        const res = await fetch(`/api/requests/${requestId}`);
        if (res.ok) {
          const data = await res.json();
          setRequestData(data);
          setOffers(data.offers || []);
        }
      } catch (err) {
        console.error('Failed to load request:', err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchRequest();
  }, [requestId]);

  // 2. Real-Time SSE Listener for Live Offers
  useEffect(() => {
    const streamUrl = `/api/requests/${requestId}/stream`;
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('OFFER_SUBMITTED', (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.requestId === requestId && data.offer) {
          // Play subtle notification chime
          try {
            const audio = new Audio('/sounds/notification.mp3');
            audio.play().catch(() => {});
          } catch {
            // Audio policy fallback
          }

          setOffers((prev) => [data.offer, ...prev]);
        }
      } catch (err) {
        console.error('Error parsing SSE offer:', err);
      }
    });

    eventSource.onerror = () => {
      // Automatic browser SSE reconnection: sync missed offers
      fetch(`/api/requests/${requestId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.offers) setOffers(data.offers);
        })
        .catch(() => {});
    };

    return () => {
      eventSource.close();
    };
  }, [requestId]);

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError(null);

    const numPrice = parseFloat(offerPrice.replace(/\D/g, ''));
    if (!numPrice || numPrice <= 0) {
      setOfferError('Iltimos, narxni to‘g‘ri kiriting');
      return;
    }

    setIsSubmittingOffer(true);
    try {
      const res = await fetch(`/api/requests/${requestId}/offer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          price: numPrice,
          currency: offerCurrency,
          condition: offerCondition,
          comment: offerComment,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Taklif yuborishda xatolik');
      }

      setOfferSuccess(true);
      setOfferPrice('');
      setOfferComment('');
    } catch (err: any) {
      setOfferError(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmittingOffer(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (!requestData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
          So‘rov topilmadi
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Ushbu ehtiyot qism so‘rovi mavjud emas yoki muddati o‘tgan.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      {/* Request Details Banner */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
            </span>
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider dark:text-emerald-400">
              Jonli so‘rov faol
            </span>
          </div>

          <span className="text-xs text-slate-400">
            {new Date(requestData.createdAt).toLocaleDateString('uz-UZ', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            {requestData.partName}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <div className="inline-flex items-center space-x-1 rounded-lg bg-blue-50 px-2.5 py-1 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Car className="h-3.5 w-3.5" />
              <span>
                {requestData.carBrand} {requestData.carModel}{' '}
                {requestData.year ? `(${requestData.year})` : ''}
              </span>
            </div>

            <div className="inline-flex items-center space-x-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5" />
              <span>{requestData.region || "O'zbekiston"}</span>
            </div>

            {requestData.condition && (
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {requestData.condition}
              </span>
            )}
          </div>

          {requestData.description && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {requestData.description}
            </p>
          )}
        </div>
      </div>

      {/* Seller Offer Submission Box (for sellers opening via Bot / Mini App) */}
      {isOfferAction && (
        <div className="rounded-3xl border border-blue-200 bg-blue-50/50 p-6 shadow-sm dark:border-blue-900/50 dark:bg-blue-950/30">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            💰 Xaridorga narx taklif qilish
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Taklifingiz xaridor ekranida real vaqtda paydo bo‘ladi.
          </p>

          <form onSubmit={handleSubmitOffer} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Valyuta
                </label>
                <select
                  value={offerCurrency}
                  onChange={(e) => setOfferCurrency(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="UZS">UZS (So'm)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Narx *
                </label>
                <input
                  type="text"
                  value={offerPrice}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '');
                    setOfferPrice(clean ? new Intl.NumberFormat('uz-UZ').format(parseInt(clean, 10)) : '');
                  }}
                  placeholder="Masalan: 85 000"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Holati
                </label>
                <select
                  value={offerCondition}
                  onChange={(e) => setOfferCondition(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="NEW">Yangi</option>
                  <option value="ORIGINAL">Original GM/OEM</option>
                  <option value="USED">Ishlatilgan (B/U)</option>
                  <option value="ANALOG">Analog</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Izoh yoki kafolat muddati
              </label>
              <input
                type="text"
                value={offerComment}
                onChange={(e) => setOfferComment(e.target.value)}
                placeholder="Masalan: Koreya mahsuloti, 6 oy kafolat, do‘konda bor..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {offerError && (
              <div className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                {offerError}
              </div>
            )}

            {offerSuccess && (
              <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                Taklifingiz muvaffaqiyatli yuborildi!
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingOffer}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-98 disabled:opacity-50"
            >
              {isSubmittingOffer ? 'Yuborilmoqda...' : 'Taklifni yuborish'}
            </button>
          </form>
        </div>
      )}

      {/* Live Offers Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Sotuvchilar takliflari ({offers.length} ta)
          </h2>
          <span className="text-xs text-slate-400">
            Real vaqtda yangilanmoqda
          </span>
        </div>

        {offers.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  {/* Price */}
                  <div className="flex items-center justify-between">
                    <PriceDisplay
                      priceUzs={offer.priceUzs}
                      priceUsd={offer.priceUsd}
                      showSecondary={true}
                      className="text-lg font-extrabold text-slate-900 dark:text-white"
                      secondaryClassName="text-xs text-slate-500 ml-2"
                    />

                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {offer.condition}
                    </span>
                  </div>

                  {/* Comment */}
                  {offer.comment && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      “{offer.comment}”
                    </p>
                  )}

                  {/* Seller Info */}
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {offer.sellerName}
                    </div>
                    <div>{offer.sellerRegion || "O'zbekiston"}</div>
                  </div>
                </div>

                {/* Contact buttons */}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {offer.sellerPhone && (
                    <a
                      href={`tel:${offer.sellerPhone}`}
                      className="inline-flex items-center justify-center space-x-1.5 rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{offer.sellerPhone}</span>
                    </a>
                  )}

                  {offer.sellerTelegram ? (
                    <a
                      href={`https://t.me/${offer.sellerTelegram.replace(/^@/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center space-x-1.5 rounded-xl bg-blue-50 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      <Send className="h-3.5 w-3.5 text-blue-600" />
                      <span>Telegram</span>
                    </a>
                  ) : (
                    <button
                      disabled
                      className="rounded-xl bg-slate-50 py-2 text-xs text-slate-400 dark:bg-slate-800/40"
                    >
                      Telegram yo‘q
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <Clock className="mx-auto h-8 w-8 text-blue-500 animate-pulse" />
            <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              Sotuvchilar javobi kutilmoqda...
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              So‘rov sotuvchilarga yuborildi. Narx takliflari tushishi bilanoq ekranda avtomatik paydo bo‘ladi.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

