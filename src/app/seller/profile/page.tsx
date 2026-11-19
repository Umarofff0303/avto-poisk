'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Store,
  MapPin,
  Save,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Building,
} from 'lucide-react';
import { LocationPickerMap } from '@/components/map/LocationPickerMap';
import { REGIONS } from '@/lib/catalog';

export default function SellerProfilePage() {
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
            setMarketAddress(data.profile.marketAddress || '');
            setMarketRow(data.profile.marketRow || '');
            setShopNumber(data.profile.shopNumber || '');
            setAddressNote(data.profile.addressNote || '');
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
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ma’lumotlarni saqlashda xatolik yuz berdi');
      }

      setSuccessMsg('Do‘kon manzili va xarita lokatsiyasi muvaffaqiyatli saqlandi!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-xs text-[#8E8E93]">
        <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[#007AFF] border-t-transparent" />
        <p className="mt-2 font-medium">Do‘kon ma’lumotlari yuklanmoqda…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] py-8 px-4">
      <div className="mx-auto max-w-2xl">
        {/* Navigation back */}
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/seller/listings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007AFF] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kabinetga qaytish</span>
          </Link>

          {isVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Tasdiqlangan rasmiy do‘kon</span>
            </span>
          )}
        </div>

        {/* Main Card */}
        <div className="overflow-hidden rounded-[10px] border border-[#E5E5EA] bg-white shadow-xs">
          <div className="border-b border-[#E5E5EA] bg-[#FAFAFC] px-5 py-4">
            <h1 className="text-base font-bold text-[#1D1D1F] flex items-center gap-2">
              <Store className="h-5 w-5 text-[#007AFF]" />
              <span>Do‘kon Jismoniy Manzili & Xarita Lokatsiyasi</span>
            </h1>
            <p className="text-xs text-[#8E8E93] mt-0.5">
              Xaridorlar do‘koningizni xaritada osongina topishi va Yandex Navigator orqali kelishi uchun lokatsiyani belgilang.
            </p>
          </div>

          <form onSubmit={handleSave} className="p-5 space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-[8px] bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-[8px] bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Store Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Do‘kon nomi *
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Masalan: GM Original Parts"
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Aloqa telefoni *
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs font-mono text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
                  required
                />
              </div>
            </div>

            {/* Region & Market Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Viloyat / Shahar *
                </label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] bg-white focus:border-[#007AFF] focus:outline-hidden"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Bozor / Ko‘cha nomi *
                </label>
                <input
                  type="text"
                  value={marketAddress}
                  onChange={(e) => setMarketAddress(e.target.value)}
                  placeholder="Masalan: Sergeli avtomobil bozori"
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
                  required
                />
              </div>
            </div>

            {/* Row & Shop Number */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Bozor qatori / Blok
                </label>
                <input
                  type="text"
                  value={marketRow}
                  onChange={(e) => setMarketRow(e.target.value)}
                  placeholder="Masalan: 4-qator yoki B-blok"
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Do‘kon raqami
                </label>
                <input
                  type="text"
                  value={shopNumber}
                  onChange={(e) => setShopNumber(e.target.value)}
                  placeholder="Masalan: 18-do‘kon"
                  className="w-full rounded-[6px] border border-[#D1D1D6] px-3 py-2 text-xs text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
                />
              </div>
            </div>

            {/* Interactive Leaflet Location Picker Map */}
            <div className="pt-2">
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1 flex items-center justify-between">
                <span>Xaritada do‘koningizning aniq nuqtasi (Apple Maps CartoDB)</span>
                <span className="text-[11px] font-normal text-[#8E8E93]">Nuqtani bosing yoki suring</span>
              </label>
              <LocationPickerMap
                value={coords}
                onChange={(c) => {
                  setCoords({ lat: c.lat, lng: c.lng });
                  if (c.marketName && !marketAddress) {
                    setMarketAddress(c.marketName);
                  }
                }}
                height={260}
              />
            </div>

            {/* Submit Button */}
            <div className="pt-3 border-t border-[#E5E5EA] flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#007AFF] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0062CC] transition-colors disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Saqlanmoqda…' : 'O‘zgarishlarni saqlash'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
