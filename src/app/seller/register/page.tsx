'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Store,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Car,
  Clock,
  Zap,
  ArrowRight,
  LogIn,
  Phone,
  MapPin,
  FileText,
  Building,
  FileCheck,
  RefreshCw,
} from 'lucide-react';
import { LocationPickerMap } from '@/components/map/LocationPickerMap';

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

interface ApplicationData {
  id: string;
  storeName: string;
  phone: string;
  address: string;
  region: string;
  innOrTaxId?: string | null;
  specializationBrands: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  createdAt: string;
}

export default function SellerRegisterPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [existingApp, setExistingApp] = useState<ApplicationData | null>(null);
  const [appLoading, setAppLoading] = useState(true);

  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('+998');
  const [innOrTaxId, setInnOrTaxId] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [addressNote, setAddressNote] = useState('');
  const [region, setRegion] = useState('Toshkent shahar');
  const [specializationBrands, setSpecializationBrands] = useState<string[]>(['Chevrolet', 'Daewoo']);
  const [notes, setNotes] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadApplication = async () => {
    try {
      setAppLoading(true);
      const res = await fetch('/api/seller/application');
      if (res.ok) {
        const data = await res.json();
        setExistingApp(data.application || null);
      }
    } catch (err) {
      console.error('Failed to load application:', err);
    } finally {
      setAppLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user) {
      loadApplication();
    } else if (status !== 'loading') {
      setAppLoading(false);
    }
  }, [session, status]);

  const toggleBrand = (brand: string) => {
    setSpecializationBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!agreedToTerms) {
      setErrorMsg('Iltimos, platforma shartlari va ommaviy ofertaga rozilik bildiring');
      return;
    }

    if (specializationBrands.length === 0) {
      setErrorMsg('Kamida bitta avtomobil brendini tanlang');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/seller/application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName: storeName.trim(),
          phone: phone.trim(),
          innOrTaxId: innOrTaxId.trim() || null,
          address: address.trim(),
          region: region.trim(),
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          addressNote: addressNote.trim() || null,
          specializationBrands,
          notes: notes.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ariza yuborishda xatolik yuz berdi');
      }

      setSuccessMsg(data.message || 'Arizangiz qabul qilindi');
      loadApplication();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === 'loading' || appLoading) {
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
          Do‘kon ochish uchun ariza berish
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Do‘koningizni ro‘yxatdan o‘tkazish va sotuvchi bo‘lish uchun avval tizimga kiring.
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

  const isSeller = (session.user as any).role === 'SELLER';

  // State 1: User is already an active approved SELLER
  if (isSeller) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-zinc-100">
            Siz rasmiy tasdiqlangan sotuvchisiz!
          </h1>
          <p className="mt-2 text-sm text-zinc-300">
            Do‘koningiz muvaffaqiyatli faollashtirilgan. Siz erkin e’lon joylashingiz, CSV fayllarni ommaviy yuklashingiz va xaridorlarga narx taklif qilishingiz mumkin.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/seller/listings/new"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-5 py-2.5 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300"
            >
              <span>+ Yangi e’lon berish</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/seller/wallet"
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#18181b] px-5 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/[0.06]"
            >
              <span>Hamyonni ko‘rish</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // State 2: User has a PENDING application under review
  if (existingApp && existingApp.status === 'PENDING') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-8 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-6">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Clock className="h-7 w-7 animate-pulse" />
            </div>
            <div>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                Moderatsiyada • Kutilmoqda
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-zinc-100">
                Arizangiz moderator tomonidan ko‘rib chiqilmoqda
              </h2>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Sizning <b>"{existingApp.storeName}"</b> nomli do‘kon ochish bo‘yicha arizangiz qabul qilingan. AvtoPoisk ma’muriyati ma’lumotlarni va shartnoma shartlarini tekshirib, 24 soat ichida do‘koningizni tasdiqlaydi va shartnoma raqami biriktiradi.
          </p>

          <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#121215] p-4 text-xs space-y-2">
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-zinc-400">
              <span>Do‘kon nomi:</span>
              <span className="font-bold text-zinc-200">{existingApp.storeName}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-zinc-400">
              <span>Telefon raqami:</span>
              <span className="font-mono text-zinc-200">{existingApp.phone}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-zinc-400">
              <span>Manzil & Hudud:</span>
              <span className="text-zinc-200">{existingApp.address}, {existingApp.region}</span>
            </div>
            <div className="flex justify-between text-zinc-400 pt-1">
              <span>Ixtisoslashgan brendlar:</span>
              <span className="text-teal-300">{existingApp.specializationBrands.join(', ')}</span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={loadApplication}
              className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Holatni tekshirish (Yangilash)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // State 3: User was REJECTED previously or submitting fresh application
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-300">
          <Store className="h-3.5 w-3.5" />
          <span>Sotuvchi bo‘lish uchun ariza</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
          Avto ehtiyot qismlari do‘konini ochish
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          AvtoPoisk platformasida xaridorlar ishonchini ta’minlash maqsadida har bir sotuvchi va do‘kon ma’muriyat tomonidan tekshirilib, shartnoma asosida tasdiqlanadi.
        </p>
      </div>

      {existingApp && existingApp.status === 'REJECTED' && (
        <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-xs text-rose-300">
          <div className="flex items-center gap-2 font-bold mb-1">
            <AlertCircle className="h-4 w-4" />
            <span>Oldingi arizangiz rad etilgan</span>
          </div>
          <p>Sababi: {existingApp.rejectionReason || 'Talablarga javob bermadi'}</p>
          <p className="mt-2 text-[11px] text-zinc-400">Ma’lumotlarni to‘g‘rilab, yangidan ariza yuborishingiz mumkin.</p>
        </div>
      )}

      {/* Sotuvchilik Talablari & Shartlari bloki */}
      <div className="mb-8 rounded-3xl border border-white/[0.08] bg-[#121215] p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-zinc-200 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-400" />
          <span>Sotuvchilar uchun qo‘yilgan asosiy talablar:</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-400">
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.04] bg-[#18181b] p-3">
            <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-zinc-200">Haqiqiy savdo nuqtasi:</span>
              <p className="mt-0.5 text-[11px] text-zinc-500">Avtobozor, do‘kon yoki ombor mavjudligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.04] bg-[#18181b] p-3">
            <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-zinc-200">Narxlar haqqoniyligi:</span>
              <p className="mt-0.5 text-[11px] text-zinc-500">E’lon va taklif qilingan narxlarning to‘g‘riligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.04] bg-[#18181b] p-3">
            <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-zinc-200">Doimiy aloqa:</span>
              <p className="mt-0.5 text-[11px] text-zinc-500">Telefon va Telegram doimiy faol bo‘lishi shart.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.04] bg-[#18181b] p-3">
            <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-zinc-200">Rasmiy shartnoma:</span>
              <p className="mt-0.5 text-[11px] text-zinc-500">Moderator tasdiqlaganidan so‘ng shartnoma biriktiriladi.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Application Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-white/[0.08] bg-[#121215] p-6 sm:p-8 space-y-5 shadow-sm"
      >
        <h3 className="font-display text-sm font-bold text-zinc-200 flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <FileText className="h-4 w-4 text-teal-400" />
          <span>Do‘kon va savdo nuqtasi anketasi</span>
        </h3>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-semibold text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
            Do‘kon yoki Savdo nuqtasi nomi *
          </label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Masalan: GM Sergeli Auto Parts yoki Omad Avto"
            className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-zinc-500" />
              <span>Telefon raqami (Doimiy faol) *</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <Building className="h-3.5 w-3.5 text-zinc-500" />
              <span>STIR (INN) yoki JSHSHIR (ixtiyoriy)</span>
            </label>
            <input
              type="text"
              value={innOrTaxId}
              onChange={(e) => setInnOrTaxId(e.target.value)}
              placeholder="Masalan: 305123456"
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-zinc-500" />
              <span>Viloyat / Shahar *</span>
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 text-xs text-zinc-100 focus:border-teal-400 focus:outline-hidden"
              required
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Aniq manzil / Bozor joyi *
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Masalan: Sergeli avtobozori, 4-qator 18-do‘kon"
              className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Do‘kon geolokatsiyasi (Xaritadan tanlang)
            </label>
            <LocationPickerMap
              value={coords}
              onChange={(c) => {
                setCoords({ lat: c.lat, lng: c.lng });
                if (c.marketName && !address) {
                  setAddress(c.marketName);
                }
              }}
              height={220}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Ixtisoslashgan avtomobil brendlari *
          </label>
          <p className="text-[11px] text-zinc-500 mb-2.5">
            Qaysi mashinalarning detallarini sotasiz? (Xaridor so‘rovlari aynan shunga qarab yuboriladi)
          </p>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_BRANDS.map((brand) => {
              const isSelected = specializationBrands.includes(brand);
              return (
                <button
                  type="button"
                  key={brand}
                  onClick={() => toggleBrand(brand)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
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

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
            Qo‘shimcha izoh yoki do‘koningiz haqida ma’lumot (ixtiyoriy)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Masalan: Faqat original GM detallar va yangi motor qismlari bilan ishlaymiz..."
            className="w-full rounded-xl border border-white/[0.1] bg-[#18181b] px-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
          />
        </div>

        {/* Shartlar bilan tanishish roziligi */}
        <div className="rounded-2xl border border-white/[0.06] bg-[#18181b] p-4 text-xs">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm border-zinc-700 bg-zinc-900 text-teal-400 focus:ring-0"
            />
            <span className="text-zinc-300 leading-relaxed text-[11px]">
              Men AvtoPoisk platformasi sotuvchilik nizomi, haqiqiy narx va sifat kafolati qoidalarini to‘liq qabul qilaman hamda ma’lumotlarim moderator tomonidan tekshirilishiga roziman.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 py-3.5 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98 disabled:opacity-50"
        >
          {isSubmitting ? (
            <span>Ariza yuborilmoqda...</span>
          ) : (
            <>
              <span>Arizani moderatorga yuborish</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
