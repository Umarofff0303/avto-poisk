'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Save,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useIsTelegram } from '@/context/TelegramContext';
import { TelegramAccountLinkCard } from '@/components/profile/TelegramAccountLinkCard';

interface AccountSecurity {
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  hasPassword: boolean;
  telegramLinked: boolean;
  telegramUsername: string | null;
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const isTma = useIsTelegram();
  const role = (session?.user as { role?: string } | undefined)?.role;

  const [account, setAccount] = useState<AccountSecurity | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    fetch('/api/user/security', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.account) {
          setAccount(data.account);
          setPhoneInput(data.account.phone || '+998');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session?.user]);

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPhone(true);
    try {
      const res = await fetch('/api/user/security', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Telefonni saqlab bo‘lmadi');
      setAccount(data.account);
      setPhoneInput(data.account.phone || '');
      toast.success('Tiklash telefon raqamingiz saqlandi!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Yangi parol va tasdiqlash paroli mos kelmadi');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/user/security', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: account?.hasPassword ? currentPassword : undefined,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parolni saqlab bo‘lmadi');
      setAccount(data.account);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Parolingiz muvaffaqiyatli yangilandi!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6 pb-24">
      <h1 className="text-xl font-bold text-[#182230]">Mening profilim</h1>

      {status === 'loading' ? (
        <p role="status" className="text-sm text-[#667085]">
          Profil yuklanmoqda…
        </p>
      ) : !session?.user ? (
        <div className="rounded-md border border-[#E2E5EA] bg-white p-5">
          <User size={28} className="text-[#667085]" aria-hidden="true" />
          <p className="my-3 text-sm text-[#667085]">
            So‘rovlaringiz va profilingizni boshqarish uchun tizimga kiring.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login?callbackUrl=/profile"
              className="inline-flex h-10 items-center rounded bg-[var(--accent)] px-4 text-sm font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              Kirish
            </Link>
            <Link
              href="/register?callbackUrl=/profile"
              className="inline-flex h-10 items-center rounded border border-[#CBD1DA] bg-white px-4 text-sm font-semibold text-[#182230] hover:bg-slate-50"
            >
              Ro‘yxatdan o‘tish
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-md border border-[#E2E5EA] bg-white p-4">
            <h2 className="font-bold text-[#182230]">
              {account?.name || session.user.name || 'Foydalanuvchi'}
            </h2>
            <p className="mt-1 break-all text-sm text-[#667085]">
              {account?.email || session.user.email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--accent-hover)]">
                {role === 'SELLER'
                  ? 'Tasdiqlangan sotuvchi'
                  : role === 'ADMIN'
                    ? 'Administrator'
                    : 'Xaridor'}
              </span>
              {account && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                    account.hasPassword
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {account.hasPassword ? 'Parol o‘rnatilgan' : 'Parol hali o‘rnatilmagan'}
                  </span>
                </span>
              )}
            </div>
          </div>

          {account && (
            <TelegramAccountLinkCard
              connected={account.telegramLinked}
              username={account.telegramUsername}
            />
          )}

          <nav className="divide-y divide-[#E2E5EA] rounded-md border border-[#E2E5EA] bg-white">
            <Link href="/requests" className="flex items-center gap-3 p-4 text-sm font-medium hover:bg-slate-50">
              <ClipboardList size={18} className="text-[var(--accent)]" aria-hidden="true" />
              <span>So‘rovlarim</span>
              <ChevronRight size={15} className="ml-auto text-[#667085]" aria-hidden="true" />
            </Link>
            <Link
              href={role === 'SELLER' ? '/seller/listings' : '/seller/register'}
              className="flex items-center gap-3 p-4 text-sm font-medium hover:bg-slate-50"
            >
              <Store size={18} className="text-[var(--accent)]" aria-hidden="true" />
              <span>{role === 'SELLER' ? 'Sotuvchi kabineti' : 'Sotuvchi bo‘lish'}</span>
              <ChevronRight size={15} className="ml-auto text-[#667085]" aria-hidden="true" />
            </Link>
            {role === 'SELLER' && (
              <Link
                href="/seller/location"
                className="flex items-center gap-3 p-4 text-sm font-medium hover:bg-slate-50"
              >
                <Phone size={18} className="text-[var(--accent)]" aria-hidden="true" />
                <span>Do‘kon lokatsiyasi (Yandex Maps link yaratish)</span>
                <ChevronRight size={15} className="ml-auto text-[#667085]" aria-hidden="true" />
              </Link>
            )}
          </nav>

          {/* Recovery Phone Form */}
          <form
            onSubmit={handleSavePhone}
            className="space-y-3 rounded-md border border-[#E2E5EA] bg-white p-4"
          >
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182230]">
                <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Tiklash telefon raqami</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Parolni unutib qo‘ysangiz, login va shu telefon raqami mos kelsa AVTOPOISK emailingizga tiklash kodini yuboradi.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="profile-phone" className="sr-only">
                Telefon raqami
              </label>
              <input
                id="profile-phone"
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+998 90 123 45 67…"
                className="h-10 flex-1 rounded border border-[#CBD1DA] px-3 font-mono text-xs tabular-nums text-[#182230] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPhone}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingPhone ? 'Saqlanmoqda…' : 'Raqamni saqlash'}</span>
              </button>
            </div>
          </form>

          {/* Password Change / Setup Form */}
          {role !== 'ADMIN' && (
            <form
              onSubmit={handleSavePassword}
              className="space-y-3 rounded-md border border-[#E2E5EA] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182230]">
                    <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>
                      {account?.hasPassword ? 'Parolni o‘zgartirish' : 'Hisob uchun parol o‘rnatish'}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Xavfsizlik uchun parollar shifrlangan holda saqlanadi; istalgan vaqt shu yerdan yangi parol o‘rnatishingiz mumkin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  aria-label={showPasswords ? 'Parollarni yashirish' : 'Parollarni ko‘rsatish'}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#E2E5EA] text-[#667085] hover:text-[#182230]"
                >
                  {showPasswords ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {account?.hasPassword && (
                <div>
                  <label
                    htmlFor="profile-current-password"
                    className="mb-1 block text-xs font-semibold text-[#182230]"
                  >
                    Joriy parol
                  </label>
                  <input
                    id="profile-current-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Joriy parolingiz…"
                    className="h-10 w-full rounded border border-[#CBD1DA] px-3 text-xs text-[#182230] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-new-password"
                    className="mb-1 block text-xs font-semibold text-[#182230]"
                  >
                    Yangi parol (kamida 8 belgi)
                  </label>
                  <input
                    id="profile-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Yangi parol…"
                    className="h-10 w-full rounded border border-[#CBD1DA] px-3 text-xs text-[#182230] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-confirm-password"
                    className="mb-1 block text-xs font-semibold text-[#182230]"
                  >
                    Yangi parolni tasdiqlang
                  </label>
                  <input
                    id="profile-confirm-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Parolni takrorlang…"
                    className="h-10 w-full rounded border border-[#CBD1DA] px-3 text-xs text-[#182230] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex h-10 items-center gap-1.5 rounded bg-[var(--accent)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savingPassword ? 'Saqlanmoqda…' : 'Parolni saqlash'}</span>
                </button>
              </div>
            </form>
          )}

          {!isTma && (
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: '/' })}
              className="rounded border border-[#CBD1DA] bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              Chiqish
            </button>
          )}
        </>
      )}
    </div>
  );
}
