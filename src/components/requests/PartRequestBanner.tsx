'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Send, Upload, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ImageUploader } from '@/components/upload/ImageUploader';

interface PartRequestBannerProps {
  initialQuery?: string;
  selectedCarName?: string | null;
  carModelId?: string | null;
  className?: string;
}

export function PartRequestBanner({
  initialQuery = '',
  selectedCarName = '',
  carModelId = null,
  className = '',
}: PartRequestBannerProps) {
  const router = useRouter();
  const [partName, setPartName] = useState(initialQuery);
  const [buyerPhone, setBuyerPhone] = useState('+998');
  const [images, setImages] = useState<string[]>([]);
  const [showImageUpload, setShowImageUpload] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!partName.trim()) {
      setErrorMsg('Iltimos, kerakli detal nomini yozing');
      return;
    }

    const cleanPhone = buyerPhone.replace(/\s+/g, '');
    if (!cleanPhone || cleanPhone.length < 9) {
      setErrorMsg('Iltimos, telefon raqamingizni to‘g‘ri kiriting');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partName: partName.trim(),
          carModelId: carModelId || undefined,
          carModel: selectedCarName || undefined,
          buyerPhone: cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`,
          images,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'So‘rov yuborishda xatolik yuz berdi');
      }

      // Redirect directly to the live request offers room
      router.push(`/requests/${data.requestId}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-sky-500/20 bg-[#0F172A] p-5 shadow-2xl sm:p-7 ${className}`}
    >
      {/* Decorative gradient overlay */}
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative z-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-teal-300">
              <Sparkles className="h-3 w-3" />
              <span>AvtoPoisk Radar</span>
            </div>
            <h3 className="mt-2 text-lg font-black tracking-tight text-white sm:text-xl md:text-2xl">
              Kerakli detal topilmadimi? <span className="text-teal-400">120+ sotuvchiga</span> bir vaqtda so‘rov yuboring!
            </h3>
            <p className="mt-1 max-w-2xl text-xs text-slate-300 sm:text-sm">
              Qism nomini yoki ustaning tashlagan rasmini qoldiring. Toshkent, Sergeli va butun O‘zbekiston do‘konlari o‘zlari sizga narx va yetkazib berish shartlarini yuboradi.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            {/* Detal nomi */}
            <div className="sm:col-span-5">
              <input
                type="text"
                required
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                placeholder="Masalan: Cobalt old bamper, oq rang..."
                className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs text-white placeholder-slate-400 focus:border-teal-400 focus:bg-white/[0.1] focus:outline-none sm:text-sm"
              />
            </div>

            {/* Telefon raqami */}
            <div className="sm:col-span-4">
              <input
                type="tel"
                required
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="+998901234567"
                className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 font-mono text-xs text-white placeholder-slate-400 focus:border-teal-400 focus:bg-white/[0.1] focus:outline-none sm:text-sm"
              />
            </div>

            {/* Yuborish tugmasi */}
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-400 px-4 text-xs font-black text-zinc-950 shadow-lg shadow-teal-500/25 transition-all hover:bg-teal-300 active:scale-98 disabled:opacity-50 sm:text-sm"
              >
                <Send className="h-4 w-4" />
                <span>{isSubmitting ? 'Yuborilmoqda...' : 'Narx so‘rash'}</span>
              </button>
            </div>
          </div>

          {/* Rasm qo'shish toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowImageUpload(!showImageUpload)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200 transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{showImageUpload ? 'Rasm oynasini yopish' : '+ Ustaning rasmini yuklash (ixtiyoriy)'}</span>
              {images.length > 0 && (
                <span className="rounded-full bg-teal-500/20 px-1.5 py-0.5 text-[10px] text-teal-300">
                  {images.length} ta rasm
                </span>
              )}
            </button>

            <span className="text-[11px] text-slate-400">
              ⚡ Telegram Bot va Web orqali real vaqtda sotuvchilarga yetkaziladi
            </span>
          </div>

          {showImageUpload && (
            <div className="rounded-xl border border-white/10 bg-black/30 p-3 mt-2">
              <ImageUploader
                onUploadComplete={(urls) => setImages(urls)}
                initialImages={images}
                maxImages={3}
                compact
              />
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
