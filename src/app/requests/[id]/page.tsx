'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, use } from 'react';
import { useSearchParams } from 'next/navigation';
import { Car, Clock, MapPin, Phone, Send, ShieldCheck, Tag, Star, AlertCircle, PlusCircle, CheckCircle2, Store } from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { StoreLocationBadge } from '@/components/map/StoreLocationBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { toast } from 'sonner';

interface OfferItem {
  id: string;
  priceUzs: number;
  priceUsd: number;
  condition: string;
  comment?: string | null;
  deliveryDays?: number;
  isAccepted?: boolean;
  sellerName: string;
  storeName?: string | null;
  marketAddress?: string | null;
  isVerified?: boolean;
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
  isOwner?: boolean;
  isAdmin?: boolean;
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false);

  // Seller offer form states
  const [offerPrice, setOfferPrice] = useState('');
  const [offerCurrency, setOfferCurrency] = useState<'UZS' | 'USD'>('UZS');
  const [offerCondition, setOfferCondition] = useState('NEW');
  const [offerComment, setOfferComment] = useState('');
  const [offerSuccess, setOfferSuccess] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  // Accept offer states
  const [confirmOfferId, setConfirmOfferId] = useState<string | null>(null);
  const [acceptingOfferId, setAcceptingOfferId] = useState<string | null>(null);
  const [acceptSuccess, setAcceptSuccess] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  // 1. Initial Load of Request & Existing Offers
  useEffect(() => {
    async function fetchRequest() {
      try {
        const res = await fetch(`/api/requests/${requestId}`);
        if (!res.ok) throw new Error('So‘rov ma’lumotlarini yuklab bo‘lmadi.');
        const data = await res.json();
        setRequestData(data);
        setOffers(data.offers || []);
      } catch (err) {
        console.error('Failed to load request:', err);
        setLoadError(err instanceof Error ? err.message : 'So‘rovni yuklashda xatolik yuz berdi.');
      } finally {
        setIsLoading(false);
      }
    }
    fetchRequest();
  }, [requestId]);

  // 2. Real-Time SSE Listener for Live Offers & Offer Acceptance
  useEffect(() => {
    const streamUrl = `/api/requests/${requestId}/stream`;
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('OFFER_SUBMITTED', (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.requestId === requestId && data.offer) {
          try {
            const audio = new Audio('/sounds/notification.mp3');
            audio.play().catch(() => {});
          } catch {}

          setOffers((prev) => [data.offer, ...prev]);
        }
      } catch (err) {
        console.error('Error parsing SSE offer:', err);
      }
    });

    eventSource.addEventListener('OFFER_ACCEPTED', (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.requestId === requestId) {
          setRequestData((prev) => (prev ? { ...prev, status: 'FULFILLED' } : null));
          setOffers((prev) =>
            prev.map((o) => ({
              ...o,
              isAccepted: o.id === data.acceptedOfferId,
            }))
          );
        }
      } catch (err) {
        console.error('Error parsing SSE offer accepted:', err);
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

  const handleAcceptOffer = async (offerId: string) => {
    setAcceptingOfferId(offerId);
    setAcceptError(null);
    setAcceptSuccess(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offerId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Taklifni qabul qilishda xatolik');
      const successText = 'Taklif muvaffaqiyatli qabul qilindi! Sotuvchiga xabar yuborildi.';
      setAcceptSuccess(successText);
      toast.success(successText);
      setRequestData((prev) => (prev ? { ...prev, status: 'FULFILLED' } : null));
      setOffers((prev) =>
        prev.map((o) => ({
          ...o,
          isAccepted: o.id === offerId,
        }))
      );
      setConfirmOfferId(null);
    } catch (err: any) {
      const message = err.message || 'Xatolik yuz berdi';
      setAcceptError(message);
      toast.error(message);
    } finally {
      setAcceptingOfferId(null);
    }
  };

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
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  if (!requestData && loadError) {
    return <div className="mx-auto max-w-2xl px-4 py-16 text-center" role="alert"><AlertCircle className="mx-auto h-12 w-12 text-slate-400" /><h2 className="mt-3 text-lg font-bold">So‘rovni yuklab bo‘lmadi</h2><p className="mt-1 text-sm text-slate-500">{loadError}</p><button type="button" onClick={() => { setIsLoading(true); setLoadError(null); fetch(`/api/requests/${requestId}`).then(async (res) => { if (!res.ok) throw new Error('So‘rov ma’lumotlarini yuklab bo‘lmadi.'); const data = await res.json(); setRequestData(data); setOffers(data.offers || []); }).catch((err) => setLoadError(err instanceof Error ? err.message : 'Xatolik')).finally(() => setIsLoading(false)); }} className="mt-4 rounded border border-slate-300 px-4 py-2 text-sm font-semibold">Qayta urinish</button></div>;
  }

  if (!requestData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-3 text-lg font-bold text-[var(--foreground)]">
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
      <div className="rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
        {acceptSuccess && (
          <div className="mb-4 flex items-center space-x-2 rounded bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{acceptSuccess}</span>
          </div>
        )}

        {acceptError && (
          <div className="mb-4 flex items-center space-x-2 rounded bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{acceptError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center space-x-2">
            {requestData.status === 'FULFILLED' ? (
              <>
                <span className="flex h-3 w-3 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  Ehtiyot qism topildi (Yopilgan)
                </span>
              </>
            ) : requestData.status === 'CLOSED' ? (
              <>
                <span className="flex h-3 w-3 rounded-full bg-slate-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  So‘rov yopilgan
                </span>
              </>
            ) : (
              <>
                <span className="relative flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  Jonli so‘rov faol
                </span>
              </>
            )}
          </div>

          <span className="text-xs text-slate-500">
            {new Date(requestData.createdAt).toLocaleDateString('uz-UZ', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <h1 className="text-2xl font-black text-[var(--foreground)]">
            {requestData.partName}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
            <div className="inline-flex items-center space-x-1 rounded bg-[var(--accent-soft)] px-2.5 py-1 text-[var(--accent-hover)]">
              <Car className="h-3.5 w-3.5" />
              <span>
                {requestData.carBrand} {requestData.carModel}{' '}
                {requestData.year ? <span className="font-mono tabular-nums">({requestData.year})</span> : ''}
              </span>
            </div>

            <div className="inline-flex items-center space-x-1 rounded bg-slate-100 px-2.5 py-1 text-slate-700">
              <MapPin className="h-3.5 w-3.5" />
              <span>{requestData.region || "O'zbekiston"}</span>
            </div>

            {requestData.condition && (
              <span className="rounded bg-emerald-50 px-2.5 py-1 text-emerald-700">
                {requestData.condition}
              </span>
            )}
          </div>

          {requestData.description && (
            <p className="mt-2 text-xs text-slate-600">
              {requestData.description}
            </p>
          )}
        </div>
      </div>

      {/* Seller Offer Submission Box (for sellers opening via Bot / Mini App) */}
      {isOfferAction && (
        <div className="rounded-md border border-border bg-[var(--accent-soft)] p-6 shadow-sm">
          <h2 className="text-base font-bold text-[var(--foreground)]">
            💰 Xaridorga narx taklif qilish
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Taklifingiz xaridor ekranida real vaqtda paydo bo‘ladi.
          </p>

          <form onSubmit={handleSubmitOffer} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Valyuta
                </label>
                <select
                  value={offerCurrency}
                  onChange={(e) => setOfferCurrency(e.target.value as any)}
                  className="w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="UZS">So‘m (UZS)</option>
                  <option value="USD">AQSh dollari (USD)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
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
                  className="w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-sm font-semibold"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Holati
                </label>
                <select
                  value={offerCondition}
                  onChange={(e) => setOfferCondition(e.target.value)}
                  className="w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="NEW">Yangi</option>
                  <option value="ORIGINAL">Original GM/OEM</option>
                  <option value="USED">Ishlatilgan (B/U)</option>
                  <option value="ANALOG">Analog</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Izoh yoki kafolat muddati
              </label>
              <input
                type="text"
                value={offerComment}
                onChange={(e) => setOfferComment(e.target.value)}
                placeholder="Masalan: Koreya mahsuloti, 6 oy kafolat, do‘konda bor..."
                className="w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-xs"
              />
            </div>

            {offerError && (
              <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">
                {offerError}
              </div>
            )}

            {offerSuccess && (
              <div className="rounded bg-emerald-50 p-2.5 text-xs text-emerald-800">
                Taklifingiz muvaffaqiyatli yuborildi!
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingOffer}
              className="w-full rounded bg-[var(--accent)] py-2.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {isSubmittingOffer ? 'Yuborilmoqda...' : 'Taklifni yuborish'}
            </button>
          </form>
        </div>
      )}

      {/* Live Offers Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--foreground)]">
            Sotuvchilar takliflari (<span className="font-mono tabular-nums">{offers.length}</span> ta)
          </h2>
          <span className="text-xs text-slate-500">
            Real vaqtda yangilanmoqda
          </span>
        </div>

        {offers.length > 0 ? (
          <div className="space-y-3">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className={`flex flex-col justify-between rounded-md border bg-white p-4 shadow-sm md:flex-row md:items-center md:gap-6 ${
                  offer.isAccepted
                    ? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-500/20'
                    : 'border-[var(--border)] hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  {offer.isAccepted && (
                    <div className="mb-3 inline-flex items-center space-x-1.5 rounded bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>Tanlangan narx taklifi</span>
                    </div>
                  )}

                  {/* Price */}
                  <div className="flex items-center justify-between">
                    <PriceDisplay
                      priceUzs={offer.priceUzs}
                      priceUsd={offer.priceUsd}
                      showSecondary={true}
                      monospace={false}
                      className="text-lg font-extrabold text-[var(--foreground)]"
                      secondaryClassName="ml-2 text-xs text-slate-500"
                    />

                    <span className="rounded bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {offer.condition === 'USED' ? 'Ishlatilgan' : offer.condition === 'ORIGINAL' ? 'Original' : offer.condition === 'ANALOG' ? 'Analog' : 'Yangi'}
                    </span>
                  </div>

                  {/* Comment */}
                  {offer.comment && (
                    <p className="mt-2 text-xs text-slate-600">
                      “{offer.comment}”
                    </p>
                  )}

                  {/* Seller & Market Address Info */}
                  <div className="mt-3 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-500">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1 font-semibold text-slate-800">
                        <span>{offer.storeName || offer.sellerName}</span>
                        {offer.isVerified && (
                          <span title="Tasdiqlangan do‘kon">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          </span>
                        )}
                      </div>
                      <div>{offer.sellerRegion || "O'zbekiston"}</div>
                    </div>

                    {offer.marketAddress && (
                      <div className="pt-0.5">
                        <StoreLocationBadge
                          storeName={offer.storeName || offer.sellerName}
                          marketAddress={offer.marketAddress}
                          region={offer.sellerRegion}
                          variant="inline"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 w-full space-y-2 border-t border-slate-100 pt-3 md:mt-0 md:max-w-sm md:border-0 md:pt-0">
                  {/* Accept offer button (available only to request owner when open) */}
                  {(requestData.isOwner || requestData.isAdmin) && requestData.status === 'OPEN' && !offer.isAccepted && (
                    <button
                      type="button"
                      onClick={() => setConfirmOfferId(offer.id)}
                      disabled={acceptingOfferId === offer.id}
                      className="flex w-full items-center justify-center space-x-1.5 rounded bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{acceptingOfferId === offer.id ? 'Qabul qilinmoqda...' : 'Ushbu taklifni tanlash'}</span>
                    </button>
                  )}

                  {/* Contact buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    {offer.sellerPhone && (
                      <a
                        href={`tel:${offer.sellerPhone}`}
                        className="inline-flex items-center justify-center space-x-1.5 rounded bg-slate-100 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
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
                        className="inline-flex items-center justify-center space-x-1.5 rounded bg-[var(--accent-soft)] py-2 text-xs font-semibold text-[var(--accent-hover)] hover:bg-primary-soft"
                      >
                        <Send className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Telegram</span>
                      </a>
                    ) : (
                      <button
                        disabled
                        className="rounded bg-slate-50 py-2 text-xs text-slate-400"
                      >
                        Telegram yo‘q
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-[var(--border)] bg-white p-8 text-center">
            <Clock className="mx-auto h-8 w-8 text-[var(--accent)]" />
            <h3 className="mt-2 text-sm font-bold text-[var(--foreground)]">
              Sotuvchilar javobi kutilmoqda...
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              So‘rov sotuvchilarga yuborildi. Narx takliflari tushishi bilanoq ekranda avtomatik paydo bo‘ladi.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmOfferId)}
        title="Narx taklifini tanlash"
        description="Ushbu narx taklifini tasdiqlaysizmi? So‘rov yakunlanadi va sotuvchiga aloqa ma’lumotlaringiz yetkaziladi."
        confirmLabel="Ha, tanlash"
        busy={Boolean(acceptingOfferId)}
        onCancel={() => setConfirmOfferId(null)}
        onConfirm={() => {
          if (confirmOfferId) void handleAcceptOffer(confirmOfferId);
        }}
      />
    </div>
  );
}

