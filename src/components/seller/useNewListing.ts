'use client';

import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { CarModelOption } from '@/components/search/CarModelPicker';
interface BillingInfo {
  freeQuotaUsed: number;
  freeListingLimit: number;
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
  walletBalance: number;
}

export function useNewListing() {
  const router = useRouter();
  // Form states
  const [title, setTitle] = useState('');
  const [oemNumber, setOemNumber] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState<'NEW' | 'USED'>('NEW');
  const [origin, setOrigin] = useState<'ORIGINAL' | 'ANALOG' | ''>('');
  const [currency, setCurrency] = useState<'UZS' | 'USD'>('UZS');
  const [quantity, setQuantity] = useState('1');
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
        if (data.condition === 'USED') setCondition('USED');
        else if (data.condition === 'NEW' || data.condition === 'ORIGINAL' || data.condition === 'ANALOG') setCondition('NEW');
        if (data.condition === 'ORIGINAL' || data.condition === 'ANALOG') setOrigin(data.condition);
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

    const numericPrice = Number(price.replace(/\s/g, '').replace(',', '.')) || 0;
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('E‘lon sarlavhasi (qism nomi) kiritilishi shart');
      return;
    }

    const numericPrice = Number(price.replace(/\s/g, '').replace(',', '.'));
    if (!numericPrice || numericPrice <= 0) {
      setErrorMsg('Qism narxini to‘g‘ri kiriting');
      return;
    }

    if (selectedModels.length === 0) {
      setErrorMsg('Kamida bitta mos keluvchi avtomobil modelini tanlang');
      return;
    }

    if (uploading || isSubmitting || !billing) return;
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
          origin: origin || null,
          currency,
          quantity: Number(quantity),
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

          return;
        }
        throw new Error(errJson.message || errJson.error || 'E‘lonni yaratishda xatolik yuz berdi');
      }

      router.push('/seller/listings');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return { quantity, setQuantity, title, setTitle, oemNumber, setOemNumber, category, setCategory, condition, setCondition, origin, setOrigin, currency, setCurrency, price, setPrice, description, setDescription, deliveryAvailable, setDeliveryAvailable, deliveryDetails, setDeliveryDetails, uploading, setUploading, selectedModels, setSelectedModels, images, setImages, billing, isSubmitting, isAutofilling, handleAiAutofill, errorMsg, calculatedFeeUzs, hasInsufficientBalance, handleSubmit };
}

export type NewListingForm = ReturnType<typeof useNewListing>;
