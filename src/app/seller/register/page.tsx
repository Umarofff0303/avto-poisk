'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Store,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Car,
  Zap,
  ArrowRight,
  LogIn,
  Phone,
  MapPin,
  FileText,
} from 'lucide-react';

const REGIONS = [
  'Toshkent shahar',
  'Toshkent viloyati',
  'Samarqand viloyati',
  'Farg‘ona viloyati',
  'Andijon viloyati',
  'Namangan viloyati',
  'Buxoro viloyati',
  'Qashqadaryo viloyati',
  'Surxondaryo viloyati',
  'Xorazm viloyati',
  'Navoiy viloyati',
  'Jizzax viloyati',
  'Sirdaryo viloyati',
  'Qoraqalpog‘iston Respublikasi',
];

const AVAILABLE_BRANDS = [
  'Chevrolet',
  'Daewoo',
  'BYD',
  'Chery',
  'Hyundai',
  'Kia',
  'Toyota',
  'Lada',
  'Isuzu',
  'Boshqa',
];

export default function SellerRegisterPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('+998');
  const [region, setRegion] = useState('Toshkent shahar');
  const [selectedBrands, setSelectedBrands] = useState<string[]>(['Chevrolet', 'Daewoo']);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!agreedToTerms) {
      setErrorMsg('Iltimos, ommaviy oferta shartlariga rozilik bildiring');
      return;
    }

    if (selectedBrands.length === 0) {
      setErrorMsg('Kamida bitta avtomobil brendini tanlang');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/user/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'SELLER',
          name: storeName.trim(),
          phone: phone.trim(),
          region: region.trim(),
          specializationBrands: selectedBrands,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Do‘konni ro‘yxatdan o‘tkazishda xatolik yuz berdi');
      }

      // Success -> Redirect to new listing
      router.push('/seller/listings/new?registered=true');
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-400/10 text-teal-300">
          <Store className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-zinc-100">
          Do‘konni ro‘yxatdan o‘tkazish
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Do‘kon ochish va sotuvchi bo‘lish uchun avval tizimga kiring.
        </p>
        <div className="mt-6">
          <Link
            href="/login?callbackUrl=/seller/register"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-6 py-3 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98"
          >
            <LogIn className="h-4 w-4" />
            <span>Tizimga kirish (Google yoki Email)</span>
          </Link>
        </div>
      </div>
    );
  }

  // Already a seller?
  const isAlreadySeller = (session.user as any).role === 'SELLER';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-8 text-center sm:text-left">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-300">
          <Store className="h-3.5 w-3.5" />
          <span>AvtoPoisk Sotuvchilar Dasturi</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
          {isAlreadySeller ? 'Do‘kon ma’lumotlarini yangilash' : 'Avto ehtiyot qismlari do‘koningizni oching'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Bir necha daqiqada do‘koningizni rasmiylashtiring. E’lonlaringiz qidiruvda ko‘rinadi va Telegram bot orqali xaridorlar so‘rovlariga bevosita narx taklif qilasiz.
        </p>
      </div>

      {/* Benefits grid */}
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.08] bg-[#121215] p-4">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-teal-400/10 text-teal-300">
            <Zap className="h-4 w-4" />
          </div>
          <div className="text-xs font-bold text-zinc-200">20 ta bepul e’lon</div>
          <div className="mt-1 text-[11px] text-zinc-500">Boshlang‘ich bepul limit bilan e’lonlaringizni joylang.</div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121215] p-4">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300">
            <Car className="h-4 w-4" />
          </div>
          <div className="text-xs font-bold text-zinc-200">Telegram Bot xabarlari</div>
          <div className="mt-1 text-[11px] text-zinc-500">Ixtisoslashgan brendingiz bo‘yicha yangi so‘rovlar botga keladi.</div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121215] p-4">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/10 text-amber-300">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="text-xs font-bold text-zinc-200">AI CSV/Excel Import</div>
          <div className="mt-1 text-[11px] text-zinc-500">Minglab detallarni Excel orqali bir zumda yuklang.</div>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-white/[0.08] bg-[#121215] p-6 sm:p-8 space-y-6 shadow-sm"
      >
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-semibold text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Do‘kon yoki Sotuvchi nomi *
          </label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Masalan: GM Sergeli Auto Parts"
            className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-zinc-500" />
              <span>Telefon raqami *</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-zinc-500" />
              <span>Hudud / Shahar *</span>
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 text-sm text-zinc-100 focus:border-teal-400 focus:outline-hidden"
              required
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Ixtisoslashgan avtomobil brendlari *
          </label>
          <p className="text-[11px] text-zinc-500 mb-3">
            Xaridorlar aynan shu brendlar bo‘yicha ehtiyot qism so‘raganda sizga Telegramdan bildirishnoma boradi.
          </p>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_BRANDS.map((brand) => {
              const isSelected = selectedBrands.includes(brand);
              return (
                <button
                  type="button"
                  key={brand}
                  onClick={() => toggleBrand(brand)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'border border-teal-400/50 bg-teal-400/15 text-teal-300'
                      : 'border border-white/[0.08] bg-[#18181b] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>
        </div>

        {/* Terms and conditions agreement */}
        <div className="rounded-2xl border border-white/[0.06] bg-[#18181b] p-4 text-xs">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm border-zinc-700 bg-zinc-900 text-teal-400 focus:ring-0"
            />
            <span className="text-zinc-300 leading-relaxed">
              Men AvtoPoisk platformasi sotuvchilik qoidalari, foydalanuvchi shartnomasi va elektron ommaviy oferta bilan tanishdim hamda barcha shartlarni qabul qilaman.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 py-3.5 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98 disabled:opacity-50"
        >
          {isSubmitting ? (
            <span>Rasmiylashtirilmoqda...</span>
          ) : (
            <>
              <span>{isAlreadySeller ? 'Ma’lumotlarni saqlash' : 'Do‘konni faollashtirish va sotishni boshlash'}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
