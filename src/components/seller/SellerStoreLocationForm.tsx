'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Save,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { StoreLocationLinkBuilder } from '@/components/map/StoreLocationLinkBuilder';
import { REGIONS } from '@/lib/catalog';

interface SellerStoreLocationFormProps {
  /** Emphasize location link generation first (used on /seller/location). */
  focusLocation?: boolean;
}

export function SellerStoreLocationForm({ focusLocation = false }: SellerStoreLocationFormProps) {
  const { data: session, status } = useSession();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState('Toshkent shahar');
  const [marketAddress, setMarketAddress] = useState('');
  const [marketRow, setMarketRow] = useState('');
  const [shopNumber, setShopNumber] = useState('');
  const [addressNote, setAddressNote] = useState('');
  const [locationUrl, setLocationUrl] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const res = await fetch('/api/seller/profile');
        if (res.ok) {
          const data = await res.json();
          if (data.profile) {
            setStoreName(data.profile.storeName || data.profile.name || '');
            setPhone(data.profile.phone || '');
            setRegion(data.profile.region || 'Toshkent shahar');
            setMarketAddress(data.profile.marketAddress || data.profile.marketName || '');
            setMarketRow(data.profile.marketRow || '');
            setShopNumber(data.profile.shopNumber || '');
            setAddressNote(data.profile.addressNote || '');
            setLocationUrl(data.profile.locationUrl || null);
            setIsVerified(Boolean(data.profile.isVerified));
            if (data.profile.latitude && data.profile.longitude) {
              setCoords({
                lat: Number(data.profile.latitude),
                lng: Number(data.profile.longitude),
              });
            }
          }
        }
      } catch (err) {
        console.error('Profilni yuklashda xatolik:', err);
      } finally {
        setLoading(false);
      }
    }

    if (session?.user) {
      loadProfile();
    } else if (status !== 'loading') {
      setLoading(false);
    }
  }, [session, status]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/seller/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName: storeName.trim(),
          phone: phone.trim(),
          region: region.trim(),
          marketAddress: marketAddress.trim() || null,
          marketRow: marketRow.trim() || null,
          shopNumber: shopNumber.trim() || null,
          addressNote: addressNote.trim() || null,
          locationUrl: locationUrl?.trim() || null,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ma’lumotlarni saqlashda xatolik yuz berdi');
      }

      toast.success('Do‘kon manzili va Yandex Maps lokatsiyasi saqlandi!');
      setSuccessMsg('Do‘kon manzili va Yandex Maps havolasi muvaffaqiyatli saqlandi!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Xatolik yuz berdi';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-xs text-[#86868B]">
        <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        <p className="mt-2 font-medium">Do‘kon ma’lumotlari yuklanmoqda…</p>
      </div>
    );
  }

  const locationBuilderSection = (
    <StoreLocationLinkBuilder
      value={{
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        locationUrl,
      }}
      storeTitle={storeName || 'AvtoPoisk Do‘koni'}
      onChange={(next) => {
        setCoords(
          next.lat !== null && next.lng !== null
            ? { lat: next.lat, lng: next.lng }
            : null
        );
        setLocationUrl(next.locationUrl);
        if (next.marketName && !marketAddress) {
          setMarketAddress(next.marketName);
        }
      }}
    />
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/seller/listings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kabinetga qaytish</span>
          </Link>

          {isVerified && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Tasdiqlangan rasmiy do‘kon</span>
            </span>
          )}
        </div>

        <div className="overflow-hidden rounded-md border border-[#E5E5EA] bg-white shadow-sm">
          <div className="border-b border-[#E5E5EA] bg-[#FAFAFC] px-5 py-4">
            <h1 className="flex items-center gap-2 text-base font-bold text-[#1D1D1F]">
              <Store className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {focusLocation
                  ? 'Do‘kon Yandex Maps Lokatsiyasini Yaratish'
                  : 'Do‘kon Manzili va Yandex Maps Lokatsiyasi'}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-[#86868B]">
              Lokatsiyangizdan bepul Yandex Maps havolasi yarating, nusxalang va do‘koningizga biriktiring — xaridorlar bosganda to‘g‘ridan-to‘g‘ri Yandex Maps’ga o‘tadi.
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-4 p-5">
            {errorMsg && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-center gap-2 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {focusLocation && locationBuilderSection}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="seller-store-name"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Do‘kon nomi *
                </label>
                <input
                  id="seller-store-name"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Masalan: GM Original Parts…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="seller-phone"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Aloqa telefoni *
                </label>
                <input
                  id="seller-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 font-mono text-xs tabular-nums text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="seller-region"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Viloyat / Shahar *
                </label>
                <select
                  id="seller-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="min-h-10 w-full rounded border border-[#D1D1D6] bg-white px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="seller-market-address"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Bozor / Ko‘cha nomi *
                </label>
                <input
                  id="seller-market-address"
                  type="text"
                  value={marketAddress}
                  onChange={(e) => setMarketAddress(e.target.value)}
                  placeholder="Masalan: Sergeli avtomobil bozori…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="seller-market-row"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Bozor qatori / Blok
                </label>
                <input
                  id="seller-market-row"
                  type="text"
                  value={marketRow}
                  onChange={(e) => setMarketRow(e.target.value)}
                  placeholder="Masalan: 4-qator…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="seller-shop-number"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Do‘kon raqami
                </label>
                <input
                  id="seller-shop-number"
                  type="text"
                  value={shopNumber}
                  onChange={(e) => setShopNumber(e.target.value)}
                  placeholder="Masalan: 18-do‘kon…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="seller-address-note"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Mo‘ljal (ixtiyoriy)
                </label>
                <input
                  id="seller-address-note"
                  type="text"
                  value={addressNote}
                  onChange={(e) => setAddressNote(e.target.value)}
                  placeholder="Masalan: Asosiy kirish yonida…"
                  className="min-h-10 w-full rounded border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {!focusLocation && locationBuilderSection}

            <div className="flex justify-end border-t border-[#E5E5EA] pt-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center gap-2 rounded bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
