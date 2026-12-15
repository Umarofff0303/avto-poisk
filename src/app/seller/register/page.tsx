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
import { RegionPicker } from '@/components/ui/RegionPicker';
import { StoreLocationLinkBuilder } from '@/components/map/StoreLocationLinkBuilder';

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
  const { data: session, status, update } = useSession();

  const [existingApp, setExistingApp] = useState<ApplicationData | null>(null);
  const [appLoading, setAppLoading] = useState(true);

  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('+998');
  const [innOrTaxId, setInnOrTaxId] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationUrl, setLocationUrl] = useState<string | null>(null);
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

  useEffect(() => {
    if (existingApp?.status !== 'PENDING' || session?.user?.role !== 'BUYER') return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void update();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [existingApp?.status, session?.user?.role, update]);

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
          locationUrl: locationUrl?.trim() || null,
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
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-md border border-border bg-[var(--accent-soft)] text-[var(--accent)]">
          <Store className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#182230]">
          Do‘kon ochish uchun ariza berish
        </h1>
        <p className="mt-2 text-sm text-[#667085]">
          Do‘koningizni ro‘yxatdan o‘tkazish va sotuvchi bo‘lish uchun avval tizimga kiring.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login?callbackUrl=/seller/register"
            className="inline-flex min-h-11 items-center gap-2 rounded bg-[var(--accent)] px-6 py-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
          >
            <LogIn className="h-4 w-4" />
            <span>Tizimga kirish</span>
          </Link>
          <Link
            href="/register?callbackUrl=/seller/register"
            className="inline-flex min-h-11 items-center gap-2 rounded border border-[#D1D1D6] bg-white px-6 py-3 text-xs font-bold text-[#182230] hover:bg-slate-50"
          >
            <span>Yangi akkaunt ochish</span>
          </Link>
        </div>
      </div>
    );
  }

  const isSeller = session.user.role === 'SELLER';

  // State 1: User is already an active approved SELLER
  if (isSeller) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-md bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#182230]">
            Siz rasmiy tasdiqlangan sotuvchisiz!
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            Do‘koningiz muvaffaqiyatli faollashtirilgan. Siz erkin e’lon joylashingiz, CSV fayllarni ommaviy yuklashingiz va xaridorlarga narx taklif qilishingiz mumkin.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/seller/listings/new"
              className="inline-flex items-center gap-2 rounded bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              <span>+ Yangi e’lon berish</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/seller/wallet"
              className="inline-flex items-center gap-2 rounded border border-[#E2E5EA] bg-white px-5 py-2.5 text-xs font-bold text-[#182230] hover:bg-slate-50"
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
              <Clock className="h-7 w-7 " />
            </div>
            <div>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                Moderatsiyada • Kutilmoqda
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-[#182230]">
                Arizangiz moderator tomonidan ko‘rib chiqilmoqda
              </h2>
            </div>
          </div>

          <p className="text-xs text-[#667085] leading-relaxed">
            Sizning <b>"{existingApp.storeName}"</b> nomli do‘kon ochish bo‘yicha arizangiz qabul qilingan. AvtoPoisk ma’muriyati ma’lumotlarni va shartnoma shartlarini tekshirib, 24 soat ichida do‘koningizni tasdiqlaydi va shartnoma raqami biriktiradi.
          </p>

          <div className="mt-6 rounded-lg border border-[#E2E5EA] bg-[#FFFFFF] p-4 text-xs space-y-2">
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#667085]">
              <span>Do‘kon nomi:</span>
              <span className="font-bold text-[#182230]">{existingApp.storeName}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#667085]">
              <span>Telefon raqami:</span>
              <span className="font-mono text-[#182230]">{existingApp.phone}</span>
            </div>
            <div className="flex justify-between border-b border-white/[0.05] pb-2 text-[#667085]">
              <span>Manzil & Hudud:</span>
              <span className="text-[#182230]">{existingApp.address}, {existingApp.region}</span>
            </div>
            <div className="flex justify-between text-[#667085] pt-1">
              <span>Ixtisoslashgan brendlar:</span>
              <span className="text-primary">{existingApp.specializationBrands.join(', ')}</span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={loadApplication}
              className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 hover:text-amber-800 "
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
        <div className="inline-flex items-center gap-2 rounded border border-border bg-[var(--accent-soft)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
          <Store className="h-3.5 w-3.5" />
          <span>Sotuvchi bo‘lish uchun ariza</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#182230] sm:text-3xl">
          Avto ehtiyot qismlari do‘konini ochish
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#667085]">
          AvtoPoisk platformasida xaridorlar ishonchini ta’minlash maqsadida har bir sotuvchi va do‘kon ma’muriyat tomonidan tekshirilib, shartnoma asosida tasdiqlanadi.
        </p>
      </div>

      {existingApp && existingApp.status === 'REJECTED' && (
        <div className="mb-6 rounded-md border border-rose-200 bg-rose-50 p-5 text-xs text-red-700">
          <div className="mb-1 flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4" />
            <span>Oldingi arizangiz rad etilgan</span>
          </div>
          <p>Sababi: {existingApp.rejectionReason || 'Talablarga javob bermadi'}</p>
          <p className="mt-2 text-[11px] text-[#667085]">Ma’lumotlarni to‘g‘rilab, yangidan ariza yuborishingiz mumkin.</p>
        </div>
      )}

      {/* Sotuvchilik Talablari & Shartlari bloki */}
      <div className="mb-8 space-y-4 rounded-md border border-[#E2E5EA] bg-[#FFFFFF] p-6">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#182230]">
          <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
          <span>Sotuvchilar uchun qo‘yilgan asosiy talablar:</span>
        </h3>
        <div className="grid grid-cols-1 gap-3 text-xs text-[#667085] sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded border border-[#E2E5EA] bg-[#F5F6F8] p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-semibold text-[#182230]">Haqiqiy savdo nuqtasi:</span>
              <p className="mt-0.5 text-[11px] text-[#667085]">Avtobozor, do‘kon yoki ombor mavjudligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded border border-[#E2E5EA] bg-[#F5F6F8] p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-semibold text-[#182230]">Narxlar haqqoniyligi:</span>
              <p className="mt-0.5 text-[11px] text-[#667085]">E’lon va taklif qilingan narxlarning to‘g‘riligi.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded border border-[#E2E5EA] bg-[#F5F6F8] p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-semibold text-[#182230]">Doimiy aloqa:</span>
              <p className="mt-0.5 text-[11px] text-[#667085]">Telefon va Telegram doimiy faol bo‘lishi shart.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded border border-[#E2E5EA] bg-[#F5F6F8] p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-semibold text-[#182230]">Rasmiy shartnoma:</span>
              <p className="mt-0.5 text-[11px] text-[#667085]">Moderator tasdiqlaganidan so‘ng shartnoma biriktiriladi.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Application Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-md border border-[#E2E5EA] bg-[#FFFFFF] p-6 shadow-sm sm:p-8"
      >
        <h3 className="flex items-center gap-2 border-b border-[#E2E5EA] pb-3 font-display text-sm font-bold text-[#182230]">
          <FileText className="h-4 w-4 text-[var(--accent)]" />
          <span>Do‘kon va savdo nuqtasi anketasi</span>
        </h3>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#667085]">
            Do‘kon yoki Savdo nuqtasi nomi *
          </label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Masalan: GM Sergeli Auto Parts yoki Omad Avto"
            className="w-full rounded border border-[#E2E5EA] bg-[#F5F6F8] px-4 py-3 text-xs text-[#182230] placeholder:text-[#667085] focus:border-[var(--accent)] focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#667085]">
              <Phone className="h-3.5 w-3.5 text-[#667085]" />
              <span>Telefon raqami (Doimiy faol) *</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full rounded border border-[#E2E5EA] bg-[#F5F6F8] px-4 py-3 font-mono text-xs tabular-nums text-[#182230] placeholder:text-[#667085] focus:border-[var(--accent)] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#667085]">
              <Building className="h-3.5 w-3.5 text-[#667085]" />
              <span>STIR (INN) yoki JSHSHIR (ixtiyoriy)</span>
            </label>
            <input
              type="text"
              value={innOrTaxId}
              onChange={(e) => setInnOrTaxId(e.target.value)}
              placeholder="Masalan: 305123456"
              className="w-full rounded border border-[#E2E5EA] bg-[#F5F6F8] px-4 py-3 font-mono text-xs tabular-nums text-[#182230] placeholder:text-[#667085] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="seller-region" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#667085]">
              <MapPin className="h-3.5 w-3.5 text-[#667085]" />
              <span>Viloyat / Shahar *</span>
            </label>
            <RegionPicker id="seller-region" value={region} onChange={setRegion} regions={REGIONS} allowAll={false} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#667085]">
              Aniq manzil / Bozor joyi *
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Masalan: Sergeli avtobozori, 4-qator 18-do‘kon"
              className="w-full rounded border border-[#E2E5EA] bg-[#F5F6F8] px-4 py-3 text-xs text-[#182230] placeholder:text-[#667085] focus:border-[var(--accent)] focus:outline-none"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <StoreLocationLinkBuilder
              value={{ lat: coords?.lat ?? null, lng: coords?.lng ?? null, locationUrl }}
              storeTitle={storeName || 'Yangi avto ehtiyot qismlar do‘koni'}
              onChange={(next) => {
                setCoords(
                  next.lat !== null && next.lng !== null
                    ? { lat: next.lat, lng: next.lng }
                    : null
                );
                setLocationUrl(next.locationUrl);
                if (next.marketName && !address) {
                  setAddress(next.marketName);
                }
              }}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#667085]">
            Ixtisoslashgan avtomobil brendlari *
          </label>
          <p className="mb-2.5 text-[11px] text-[#667085]">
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
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${
                    isSelected
                      ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                      : 'border border-[#E2E5EA] bg-[#F5F6F8] text-[#667085] hover:text-[#182230]'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#667085]">
            Qo‘shimcha izoh yoki do‘koningiz haqida ma’lumot (ixtiyoriy)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Masalan: Faqat original GM detallar va yangi motor qismlari bilan ishlaymiz..."
            className="w-full rounded border border-[#E2E5EA] bg-[#F5F6F8] px-4 py-2.5 text-xs text-[#182230] placeholder:text-[#667085] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Shartlar bilan tanishish roziligi */}
        <div className="rounded border border-[#E2E5EA] bg-[#F5F6F8] p-4 text-xs">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[var(--accent)]"
            />
            <span className="text-[11px] leading-relaxed text-[#667085]">
              Men AvtoPoisk platformasi sotuvchilik nizomi, haqiqiy narx va sifat kafolati qoidalarini to‘liq qabul qilaman hamda ma’lumotlarim moderator tomonidan tekshirilishiga roziman.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded bg-[var(--accent)] py-3.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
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
