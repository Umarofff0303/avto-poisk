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
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-lg border border-blue-500/30 bg-[#007AFF]/10 text-blue-600">
          <Store className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
          Do‘kon ochish uchun ariza berish
        </h1>
        <p className="mt-2 text-sm text-[#86868B]">
          Do‘koningizni ro‘yxatdan o‘tkazish va sotuvchi bo‘lish uchun avval tizimga kiring.
        </p>
        <div className="mt-6">
          <Link
            href="/login?callbackUrl=/seller/register"
            className="inline-flex items-center gap-2 rounded-md bg-[#007AFF] px-6 py-3 text-xs font-bold text-white transition-all hover:bg-[#0062CC] active:scale-98"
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
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Siz rasmiy tasdiqlangan sotuvchisiz!
          </h1>
          <p className="mt-2 text-sm text-[#86868B]">
            Do‘koningiz muvaffaqiyatli faollashtirilgan. Siz erkin e’lon joylashingiz, CSV fayllarni ommaviy yuklashingiz va xaridorlarga narx taklif qilishingiz mumkin.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/seller/listings/new"
              className="inline-flex items-center gap-2 rounded-md bg-[#007AFF] px-5 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#0062CC]"
            >
              <span>+ Yangi e’lon berish</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/seller/wallet"
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-5 py-2.5 text-xs font-bold text-[#1D1D1F] hover:bg-white/[0.06]"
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
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-8 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-6">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-800">
              <Clock className="h-7 w-7 animate-pulse" />
            </div>
            <div>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                Moderatsiyada • Kutilmoqda
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-[#1D1D1F]">
                Arizangiz moderator tomonidan ko‘rib chiqilmoqda
              </h2>
            </div>
          </div>

          <p className="text-xs text-[#86868B] leading-relaxed">
            Sizning <b>"{existingApp.storeName}"</b> nomli do‘kon ochish bo‘yicha arizangiz qabul qilingan. AvtoPoisk ma’muriyati ma’lumotlarni va shartnoma shartlarini tekshirib, 24 soat ichida do‘koningizni tasdiqlaydi va shartnoma raqami biriktiradi.
          </p>

          <div className="mt-6 rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] p-4 text-xs space-y-2">
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#86868B]">
              <span>Do‘kon nomi:</span>
              <span className="font-bold text-[#1D1D1F]">{existingApp.storeName}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#86868B]">
              <span>Telefon raqami:</span>
              <span className="font-mono text-[#1D1D1F]">{existingApp.phone}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#86868B]">
              <span>Manzil & Hudud:</span>
              <span className="text-[#1D1D1F]">{existingApp.address}, {existingApp.region}</span>
            </div>
            <div className="flex justify-between text-[#86868B] pt-1">
              <span>Ixtisoslashgan brendlar:</span>
              <span className="text-blue-600">{existingApp.specializationBrands.join(', ')}</span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={loadApplication}
              className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 hover:text-amber-800 transition-colors"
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
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-[#007AFF]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-600">
          <Store className="h-3.5 w-3.5" />
          <span>Sotuvchi bo‘lish uchun ariza</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#1D1D1F] sm:text-3xl">
          Avto ehtiyot qismlari do‘konini ochish
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#86868B]">
          AvtoPoisk platformasida xaridorlar ishonchini ta’minlash maqsadida har bir sotuvchi va do‘kon ma’muriyat tomonidan tekshirilib, shartnoma asosida tasdiqlanadi.
        </p>
      </div>

      {existingApp && existingApp.status === 'REJECTED' && (
        <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-500/10 p-5 text-xs text-red-700">
          <div className="flex items-center gap-2 font-bold mb-1">
            <AlertCircle className="h-4 w-4" />
            <span>Oldingi arizangiz rad etilgan</span>
          </div>
          <p>Sababi: {existingApp.rejectionReason || 'Talablarga javob bermadi'}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Ma’lumotlarni to‘g‘rilab, yangidan ariza yuborishingiz mumkin.</p>
        </div>
      )}

      {/* Sotuvchilik Talablari & Shartlari bloki */}
      <div className="mb-8 rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-[#1D1D1F] flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-500" />
          <span>Sotuvchilar uchun qo‘yilgan asosiy talablar:</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#86868B]">
          <div className="flex items-start gap-2 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] p-3">
            <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#1D1D1F]">Haqiqiy savdo nuqtasi:</span>
              <p className="mt-0.5 text-[11px] text-[#86868B]">Avtobozor, do‘kon yoki ombor mavjudligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] p-3">
            <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#1D1D1F]">Narxlar haqqoniyligi:</span>
              <p className="mt-0.5 text-[11px] text-[#86868B]">E’lon va taklif qilingan narxlarning to‘g‘riligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] p-3">
            <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#1D1D1F]">Doimiy aloqa:</span>
              <p className="mt-0.5 text-[11px] text-[#86868B]">Telefon va Telegram doimiy faol bo‘lishi shart.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] p-3">
            <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#1D1D1F]">Rasmiy shartnoma:</span>
              <p className="mt-0.5 text-[11px] text-[#86868B]">Moderator tasdiqlaganidan so‘ng shartnoma biriktiriladi.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Application Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] p-6 sm:p-8 space-y-5 shadow-sm"
      >
        <h3 className="font-display text-sm font-bold text-[#1D1D1F] flex items-center gap-2 border-b border-[#E5E5EA] pb-3">
          <FileText className="h-4 w-4 text-blue-500" />
          <span>Do‘kon va savdo nuqtasi anketasi</span>
        </h3>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5">
            Do‘kon yoki Savdo nuqtasi nomi *
          </label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Masalan: GM Sergeli Auto Parts yoki Omad Avto"
            className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3 text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF] focus:outline-hidden"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5 flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-[#86868B]" />
              <span>Telefon raqami (Doimiy faol) *</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3 font-mono text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF] focus:outline-hidden"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5 flex items-center gap-1.5">
              <Building className="h-3.5 w-3.5 text-[#86868B]" />
              <span>STIR (INN) yoki JSHSHIR (ixtiyoriy)</span>
            </label>
            <input
              type="text"
              value={innOrTaxId}
              onChange={(e) => setInnOrTaxId(e.target.value)}
              placeholder="Masalan: 305123456"
              className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3 font-mono text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF] focus:outline-hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#86868B]" />
              <span>Viloyat / Shahar *</span>
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3 text-xs text-[#1D1D1F] focus:border-[#007AFF] focus:outline-hidden"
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
            <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5">
              Aniq manzil / Bozor joyi *
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Masalan: Sergeli avtobozori, 4-qator 18-do‘kon"
              className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3 text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF] focus:outline-hidden"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B]">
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
          <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1">
            Ixtisoslashgan avtomobil brendlari *
          </label>
          <p className="text-[11px] text-[#86868B] mb-2.5">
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
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'border border-blue-500/50 bg-[#007AFF]/15 text-blue-600'
                      : 'border border-[#E5E5EA] bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F]'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#86868B] mb-1.5">
            Qo‘shimcha izoh yoki do‘koningiz haqida ma’lumot (ixtiyoriy)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Masalan: Faqat original GM detallar va yangi motor qismlari bilan ishlaymiz..."
            className="w-full rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-4 py-2.5 text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF] focus:outline-hidden"
          />
        </div>

        {/* Shartlar bilan tanishish roziligi */}
        <div className="rounded-lg border border-[#E5E5EA] bg-[#F5F5F7] p-4 text-xs">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm border-zinc-700 bg-zinc-900 text-blue-500 focus:ring-0"
            />
            <span className="text-[#86868B] leading-relaxed text-[11px]">
              Men AvtoPoisk platformasi sotuvchilik nizomi, haqiqiy narx va sifat kafolati qoidalarini to‘liq qabul qilaman hamda ma’lumotlarim moderator tomonidan tekshirilishiga roziman.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-[#007AFF] py-3.5 text-xs font-bold text-white transition-all hover:bg-[#0062CC] active:scale-98 disabled:opacity-50"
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
