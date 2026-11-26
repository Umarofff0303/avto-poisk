'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Info, Sparkles } from 'lucide-react';
import { ImageUploader } from '@/components/upload/ImageUploader';
import { useCurrency } from '@/context/CurrencyContext';
import { CarModelPicker, type CarModelOption } from '@/components/search/CarModelPicker';

interface BillingInfo {
  freeQuotaUsed: number;
  freeListingLimit: number;
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
  walletBalance: number;
}

export default function NewListingPage() {
  const router = useRouter();
  const { currency: globalCurrency } = useCurrency();

  // Form states
  const [title, setTitle] = useState('');
  const [oemNumber, setOemNumber] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState<'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG'>('NEW');
  const [currency, setCurrency] = useState<'UZS' | 'USD'>('UZS');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryDetails, setDeliveryDetails] = useState('');
  const [uploading, setUploading] = useState(false);
  const [selectedModels, setSelectedModels] = useState<CarModelOption[]>([]);
  const [images, setImages] = useState<string[]>([]);

  // Metadata & catalog states
  const [billing, setBilling] = useState<BillingInfo | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAutofilling, setIsAutofilling] = useState(false);

  const handleAiAutofill = async () => {
    if (!oemNumber.trim() && !title.trim()) return;
    setIsAutofilling(true);
    try {
      const res = await fetch('/api/ai/autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oemNumber: oemNumber.trim(), partialTitle: title.trim() }),
      });
      if (!res.ok) throw new Error('AI to‘ldirish xatosi');
      const json = await res.json();
      const data = json.data;
      if (data) {
        if (data.title && !title) setTitle(data.title);
        if (data.category && !category) setCategory(data.category);
        if (data.description && !description) setDescription(data.description);
        if (data.condition) setCondition(data.condition);
        if (data.oemNumber && !oemNumber) setOemNumber(data.oemNumber);

        // Look up an AI suggestion on the server; never load the full catalog into the browser.
        if (data.suggestedModel) {
          const response = await fetch(`/api/cars/search?q=${encodeURIComponent(data.suggestedModel)}`, { cache: 'no-store' });
          if (response.ok) {
            const result = await response.json();
            const matched = Array.isArray(result.items) ? result.items[0] as CarModelOption | undefined : undefined;
            if (matched) setSelectedModels((previous) => previous.some((item) => item.id === matched.id) ? previous : [...previous, matched]);
          }
        }
      }
    } catch (err) {
      console.warn('AI Autofill error:', err);
    } finally {
      setIsAutofilling(false);
    }
  };
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load listing fees only. Models are queried from PostgreSQL as the seller types.
  useEffect(() => {
    async function loadData() {
      try {
        const billRes = await fetch('/api/seller/billing-status');

        if (billRes.ok) {
          const billData = await billRes.json();
          setBilling(billData);
        }
      } catch (err) {
        console.error('Failed to load listing form data:', err);
      }
    }
    loadData();
  }, []);

  // Calculate listing publication fee
  const calculatedFeeUzs = useMemo(() => {
    if (!billing) return 0;
    if (billing.freeQuotaUsed < billing.freeListingLimit || billing.chargeMode === 'FREE') {
      return 0;
    }

    const numericPrice = parseFloat(price.replace(/\D/g, '')) || 0;
    const priceInUzs =
      currency === 'USD'
        ? numericPrice * (billing.usdToUzsRate || 12800)
        : numericPrice;

    if (billing.chargeMode === 'FIXED_FEE') {
      return billing.fixedFeeAmount || 5000;
    }

    if (billing.chargeMode === 'PERCENTAGE') {
      return Math.round(priceInUzs * ((billing.percentageRate || 2) / 100));
    }

    return 0;
  }, [billing, price, currency]);

  const hasInsufficientBalance = useMemo(() => {
    if (!billing || calculatedFeeUzs === 0) return false;
    return billing.walletBalance < calculatedFeeUzs;
  }, [billing, calculatedFeeUzs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('E‘lon sarlavhasi (qism nomi) kiritilishi shart');
      return;
    }

    const numericPrice = parseFloat(price.replace(/\D/g, ''));
    if (!numericPrice || numericPrice <= 0) {
      setErrorMsg('Qism narxini to‘g‘ri kiriting');
      return;
    }

    if (selectedModels.length === 0) {
      setErrorMsg('Kamida bitta mos keluvchi avtomobil modelini tanlang');
      return;
    }

    if (uploading) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/seller/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          oemNumber: oemNumber.trim() || null,
          category: category.trim() || null,
          condition,
          currency,
          price: numericPrice,
          description: description.trim() || null,
          carModelIds: selectedModels.map((model) => model.id),
          images,
          deliveryAvailable,
          deliveryDetails: deliveryDetails.trim() || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        if (res.status === 402) {
          setErrorMsg(errJson.error || 'Balans yetarli emas. Iltimos, hamyoningizni to‘ldiring.');
          setTimeout(() => router.push('/seller/wallet'), 2500);
          return;
        }
        throw new Error(errJson.error || 'E‘lonni yaratishda xatolik yuz berdi');
      }

      router.push('/seller/listings');
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[var(--foreground)]">
          Yangi e‘lon joylashtirish
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Avto ehtiyot qism ma&apos;lumotlarini kiriting va mos keluvchi modellarni tanlang.
        </p>
      </div>

      {/* Dynamic Billing & Quota Warning Banner */}
      {billing && (
        <div
          className={`mb-6 rounded-md border p-4 text-xs ${
            calculatedFeeUzs === 0
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-blue-100 bg-[var(--accent-soft)] text-blue-900'
          }`}
        >
          <div className="flex items-start space-x-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              {calculatedFeeUzs === 0 ? (
                <span>
                  Sizning bepul e&apos;lonlar kvotangiz faol (<b className="font-mono tabular-nums">{billing.freeQuotaUsed} / {billing.freeListingLimit}</b> ishlatildi). Ushbu e&apos;lonni joylashtirish <b>MUTLAQO BEPUL</b>!
                </span>
              ) : (
                <>
                  <div>
                    Bepul e&apos;lonlar limitingiz tugagan. E&apos;lon joylashtirish narxi:{' '}
                    <b className="font-mono tabular-nums">{new Intl.NumberFormat('uz-UZ').format(calculatedFeeUzs)} so&apos;m</b> (Hamyon balansi:{' '}
                    <span className="font-mono tabular-nums">{new Intl.NumberFormat('uz-UZ').format(billing.walletBalance)}</span> so&apos;m).
                  </div>
                  {hasInsufficientBalance && (
                    <div className="font-semibold text-rose-600">
                      ⚠️ Balansingiz yetarli emas! E&apos;lon saqlanadi, ammo to&apos;lov qilinmaguncha <b>QORALAMA (DRAFT)</b> holatida qoladi.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <div className="space-y-6">
        {/* Title */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Qism nomi (Sarlavha) *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: Old tormoz kolodkasi (Brake pads)"
            className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            required
          />
        </div>

        {/* OEM & Category */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                OEM artikul raqami (bo‘lsa)
              </label>
              <button
                type="button"
                disabled={isAutofilling || (!oemNumber.trim() && !title.trim())}
                onClick={handleAiAutofill}
                className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)] hover:bg-blue-100 disabled:opacity-40"
              >
                <Sparkles className="h-3 w-3" />
                <span>{isAutofilling ? 'AI to‘ldirmoqda…' : 'AI bilan to‘ldirish'}</span>
              </button>
            </div>
            <input
              type="text"
              value={oemNumber}
              onChange={(e) => setOemNumber(e.target.value)}
              placeholder="Masalan: 96473229"
              autoCapitalize="characters"
              spellCheck={false}
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 font-mono text-sm uppercase tabular-nums text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-slate-500">OEM raqami bo‘lsa kiriting; bilmasangiz bo‘sh qoldiring.</p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Kategoriya
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Masalan: Tormoz tizimi, Xodovoy, Motor"
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Condition & Price */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Holati
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as any)}
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            >
              <option value="NEW">Yangi</option>
              <option value="USED">Ishlatilgan (B/U)</option>
              <option value="ORIGINAL">Original GM/OEM</option>
              <option value="ANALOG">Analog / Dublikat</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Valyuta
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as any)}
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 text-sm font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            >
              <option value="UZS">UZS (So&apos;m)</option>
              <option value="USD">USD (Dollar $)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Narx (<span className="font-mono">{currency}</span>) *
            </label>
            <input
              type="text"
              value={price}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, '');
                setPrice(clean ? new Intl.NumberFormat('uz-UZ').format(parseInt(clean, 10)) : '');
              }}
              placeholder="Masalan: 120 000"
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 font-mono text-sm font-bold tabular-nums text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
              required
            />
          </div>
        </div>

        <CarModelPicker
          selectedModels={selectedModels}
          onChange={setSelectedModels}
          label="Mos keluvchi avtomobil modellari *"
          hint="Bir nechta modelni qidiring. Katalogda topilmasa, brendini tanlab yangi modelni qo‘shing."
        />
        </div>

        <div className="space-y-6">

        {/* Images with Client-Side WebP Compression */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Qism rasmlari (WebP nusxa, yuqori sifat)
          </label>
          <ImageUploader
            onUploadComplete={(urls) => setImages(urls)}
            maxImages={5}
            onBusyChange={setUploading}
          />
        </div>

        <div className="rounded border border-[var(--border)] bg-white p-4">
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={deliveryAvailable} onChange={e => setDeliveryAvailable(e.target.checked)} className="accent-[var(--accent)]" />Viloyatlarga yetkazib berish bor</label>
          {deliveryAvailable && <label className="mt-3 block text-xs text-slate-600">Yetkazib berish usuli<input value={deliveryDetails} onChange={e => setDeliveryDetails(e.target.value)} maxLength={160} placeholder="Masalan: BTS yoki pochta orqali" className="catalog-input mt-1" /></label>}
        </div>
        {/* Description */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Batafsil tavsif (Ixtiyoriy)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Qismning holati, ishlab chiqaruvchi mamlakat, kafolat muddati haqida ma'lumot..."
            className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div className="flex items-center space-x-2 rounded bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded bg-[var(--accent)] py-4 text-sm font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {isSubmitting ? 'Joylashtirilmoqda...' : 'E‘lonni joylashtirish'}
        </button>
        </div>
      </form>
    </div>
  );
}

