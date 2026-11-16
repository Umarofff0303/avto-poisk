'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Send, Car, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { CarSelector, SelectedCar } from '@/components/search/CarSelector';
import { ImageUploader } from '@/components/upload/ImageUploader';

interface PartRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  initialCar?: SelectedCar | null;
}

const REGIONS = [
  'Toshkent shahar',
  'Toshkent viloyati',
  'Samarqand',
  'Farg‘ona',
  'Andijon',
  'Namangan',
  'Buxoro',
  'Qashqadaryo',
  'Surxondaryo',
  'Xorazm',
  'Navoiy',
  'Jizzax',
  'Sirdaryo',
  'Qoraqalpog‘iston',
];

export function PartRequestModal({
  isOpen,
  onClose,
  initialQuery = '',
  initialCar = null,
}: PartRequestModalProps) {
  const router = useRouter();

  const [partName, setPartName] = useState(initialQuery);
  const [selectedCar, setSelectedCar] = useState<SelectedCar | null>(initialCar);
  const [condition, setCondition] = useState<string>('ANY');
  const [region, setRegion] = useState<string>('Toshkent shahar');
  const [description, setDescription] = useState<string>('');
  const [images, setImages] = useState<string[]>([]);
  const [buyerPhone, setBuyerPhone] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!partName.trim()) {
      setErrorMsg('Iltimos, kerakli qism nomini kiriting');
      return;
    }

    if (!selectedCar?.modelId) {
      setErrorMsg('Iltimos, avtomobil modelini tanlang');
      return;
    }

    if (!buyerPhone || !/^\+998\d{9}$/.test(buyerPhone.replace(/\s+/g, ''))) {
      setErrorMsg('Bog‘lanish uchun to‘g‘ri telefon raqam kiriting (+998XXXXXXXXX)');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partName: partName.trim(),
          carModelId: selectedCar.modelId,
          carBrand: selectedCar.brandName,
          carModel: selectedCar.modelName,
          year: selectedCar.year || null,
          vinCode: selectedCar.vin || null,
          condition: condition === 'ANY' ? null : condition,
          region,
          description: description.trim() || null,
          images,
          buyerPhone: buyerPhone.replace(/\s+/g, ''),
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'So‘rov yuborishda xatolik yuz berdi');
      }

      const data = await res.json();
      onClose();
      // Redirect buyer directly to live offers stream
      router.push(`/requests/${data.requestId}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="rounded-xl bg-blue-100 p-2 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Barcha sotuvchilarga so‘rov yuborish
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                So‘rovingiz mos sotuvchilarning Telegram botiga va tizimga yuboriladi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Car Model Selector */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Avtomobil modeli *
            </label>
            <CarSelector
              onSelectCar={(car) => setSelectedCar(car)}
              initialCar={selectedCar}
            />
          </div>

          {/* Part Name */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Qism nomi *
            </label>
            <input
              type="text"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder="Masalan: Old amortizator, Dinamo, Fara..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              required
            />
          </div>

          {/* Condition & Region */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Holati
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="ANY">Farqi yo‘q (Har qanday)</option>
                <option value="NEW">Faqat yangi</option>
                <option value="USED">Faqat ishlatilgan (B/U)</option>
                <option value="ORIGINAL">Faqat original</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Hududingiz
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Contact Phone */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Telefon raqamingiz (+998...) *
            </label>
            <input
              type="text"
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              required
            />
          </div>

          {/* Photos */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Eski qism rasmi yoki namunasi (Ixtiyoriy)
            </label>
            <ImageUploader
              onUploadComplete={(urls) => setImages(urls)}
              maxImages={3}
            />
          </div>

          {/* Description */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Qo‘shimcha izoh
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Masalan: 1.5 motor uchun, chap tomon, oq rang..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center space-x-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center space-x-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Yuborilmoqda...' : 'Sotuvchilarga yuborish'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

