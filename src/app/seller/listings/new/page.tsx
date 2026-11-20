'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PlusCircle, AlertCircle, Info, DollarSign, Car, Check, ArrowRight, Sparkles } from 'lucide-react';
import { ImageUploader } from '@/components/upload/ImageUploader';
import { useCurrency } from '@/context/CurrencyContext';

interface CarBrandOption {
  id: string;
  name: string;
  models: { id: string; name: string }[];
}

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
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);

  // Metadata & catalog states
  const [catalog, setCatalog] = useState<CarBrandOption[]>([]);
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

        // Auto-select car model if matched in catalog
        if (data.suggestedModel && catalog.length > 0) {
          for (const brand of catalog) {
            const matched = brand.models.find((m) =>
              m.name.toLowerCase().includes(data.suggestedModel.toLowerCase())
            );
            if (matched && !selectedModelIds.includes(matched.id)) {
              setSelectedModelIds((prev) => [...prev, matched.id]);
              break;
            }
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

  // Load car catalog and billing info
  useEffect(() => {
    async function loadData() {
      try {
        const [catRes, billRes] = await Promise.all([
          fetch('/api/cars/catalog'),
          fetch('/api/seller/billing-status'),
        ]);

        if (catRes.ok) {
          const catData = await catRes.json();
          setCatalog(catData);
        }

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

  const toggleModelSelection = (modelId: string) => {
    setSelectedModelIds((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId]
    );
  };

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

    if (selectedModelIds.length === 0) {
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
          carModelIds: selectedModelIds,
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
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Yangi e‘lon joylashtirish
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Avto ehtiyot qism ma'lumotlarini kiriting va mos keluvchi modellarni tanlang.
        </p>
      </div>

      {/* Dynamic Billing & Quota Warning Banner */}
      {billing && (
        <div
          className={`mb-6 rounded-lg border p-4 text-xs ${
            calculatedFeeUzs === 0
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300'
              : hasInsufficientBalance
              ? 'border-blue-100 bg-blue-50 text-blue-800 dark:border-blue-800/40 dark:bg-blue-950/30 dark:text-blue-200'
              : 'border-blue-100 bg-blue-50 text-blue-800 dark:border-blue-800/40 dark:bg-blue-950/30 dark:text-blue-200'
          }`}
        >
          <div className="flex items-start space-x-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              {calculatedFeeUzs === 0 ? (
                <span>
                  Sizning bepul e'lonlar kvotangiz faol (<b>{billing.freeQuotaUsed} / {billing.freeListingLimit}</b> ishlatildi). Ushbu e'lonni joylashtirish <b>MUTLAQO BEPUL</b>!
                </span>
              ) : (
                <>
                  <div>
                    Bepul e'lonlar limitingiz tugagan. E'lon joylashtirish narxi:{' '}
                    <b>{new Intl.NumberFormat('uz-UZ').format(calculatedFeeUzs)} so'm</b> (Hamyon balansi:{' '}
                    {new Intl.NumberFormat('uz-UZ').format(billing.walletBalance)} so'm).
                  </div>
                  {hasInsufficientBalance && (
                    <div className="font-semibold text-rose-600 dark:text-rose-400">
                      ⚠️ Balansingiz yetarli emas! E'lon saqlanadi, ammo to'lov qilinmaguncha <b>QORALAMA (DRAFT)</b> holatida qoladi.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <div className="space-y-6">
        {/* Title */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Qism nomi (Sarlavha) *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: Old tormoz kolodkasi (Brake pads)"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            required
          />
        </div>

        {/* OEM & Category */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                OEM raqami (Ixtiyoriy)
              </label>
              <button
                type="button"
                disabled={isAutofilling || (!oemNumber.trim() && !title.trim())}
                onClick={handleAiAutofill}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600/10 px-2 py-0.5 text-[11px] font-semibold text-blue-500 hover:bg-[#0062CC]/20 disabled:opacity-40 transition-colors"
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
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm uppercase text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Kategoriya
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Masalan: Tormoz tizimi, Xodovoy, Motor"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        {/* Condition & Price */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Holati
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="NEW">Yangi</option>
              <option value="USED">Ishlatilgan (B/U)</option>
              <option value="ORIGINAL">Original GM/OEM</option>
              <option value="ANALOG">Analog / Dublikat</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Valyuta
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="UZS">UZS (So'm)</option>
              <option value="USD">USD (Dollar $)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Narx ({currency}) *
            </label>
            <input
              type="text"
              value={price}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, '');
                setPrice(clean ? new Intl.NumberFormat('uz-UZ').format(parseInt(clean, 10)) : '');
              }}
              placeholder="Masalan: 120 000"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              required
            />
          </div>
        </div>

        {/* Multi-Select Compatible Car Models */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Mos keluvchi avtomobil modellari (Ko'p tanlovli) *
          </label>
          <p className="mb-2 text-[11px] text-slate-500">
            Bir nechta modelni tanlashingiz mumkin (masalan, ehtiyot qism ham Cobalt, ham Gentraga to'g'ri kelsa):
          </p>
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            {catalog.map((brand) => (
              <div key={brand.id} className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {brand.name}
                </span>
                <div className="flex flex-wrap gap-2">
                  {brand.models.map((model) => {
                    const isSelected = selectedModelIds.includes(model.id);
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => toggleModelSelection(model.id)}
                        className={`inline-flex items-center space-x-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        <span>{model.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>

        <div className="space-y-6">

        {/* Images with Client-Side WebP Compression */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Qism rasmlari (Avtomatik WebP &lt;150KB)
          </label>
          <ImageUploader
            onUploadComplete={(urls) => setImages(urls)}
            maxImages={5}
            onBusyChange={setUploading}
          />
        </div>

        <div className="rounded border border-gray-300 bg-white p-4">
          <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={deliveryAvailable} onChange={e => setDeliveryAvailable(e.target.checked)} className="accent-slate-800" />Viloyatlarga yetkazib berish bor</label>
          {deliveryAvailable && <label className="mt-3 block text-xs text-gray-600">Yetkazib berish usuli<input value={deliveryDetails} onChange={e => setDeliveryDetails(e.target.value)} maxLength={160} placeholder="Masalan: BTS yoki pochta orqali" className="catalog-input mt-1" /></label>}
        </div>
        {/* Description */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Batafsil tavsif (Ixtiyoriy)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Qismning holati, ishlab chiqaruvchi mamlakat, kafolat muddati haqida ma'lumot..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {errorMsg && (
          <div className="flex items-center space-x-2 rounded-md bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-[#007AFF] py-4 text-sm font-bold text-zinc-950 transition-all hover:bg-[#0062CC] active:scale-98 disabled:opacity-50"
        >
          {isSubmitting ? 'Joylashtirilmoqda...' : 'E‘lonni joylashtirish'}
        </button>
        </div>
      </form>
    </div>
  );
}

