'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import Link from 'next/link';
import { Mail, KeyRound, ArrowRight, ShieldCheck, RefreshCw, AlertCircle, CheckCircle2, UserCheck, Store } from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/';
  const { data: session, status } = useSession();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  // If already logged in, redirect based on role or callbackUrl
  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      if (callbackUrl && callbackUrl !== '/' && !callbackUrl.includes('/login')) {
        router.push(callbackUrl);
      } else {
        const role = (session.user as any)?.role;
        if (role === 'ADMIN') {
          router.push('/admin');
        } else if (role === 'SELLER') {
          router.push('/seller');
        } else {
          router.push('/');
        }
      }
    }
  }, [status, session, router, callbackUrl]);

  // Countdown timer for resending OTP
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Check if opened inside Telegram Mini App and auto-login
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.initData) {
      const initData = (window as any).Telegram.WebApp.initData;
      if (initData && status === 'unauthenticated') {
        setIsLoading(true);
        signIn('telegram-initdata', { initData, redirect: false })
          .then((res) => {
            if (res?.ok) {
              router.push(callbackUrl);
            }
          })
          .catch(() => {})
          .finally(() => setIsLoading(false));
      }
    }
  }, [status, callbackUrl, router]);

  // Send Email OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setErrorMsg('Iltimos, to‘g‘ri email manzilini kiriting');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Kod yuborishda xatolik yuz berdi');
      }

      setIsOtpSent(true);
      setSuccessMsg('6 xonali tasdiqlash kodi emailingizga yuborildi');
      setResendTimer(60);
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP and Sign In
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) {
      setErrorMsg('6 xonali tasdiqlash kodini to‘liq kiriting');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await signIn('email-otp', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        redirect: false,
      });

      if (res?.error) {
        throw new Error('Noto‘g‘ri yoki muddati o‘tgan tasdiqlash kodi');
      }

      setSuccessMsg('Muvaffaqiyatli kirdingiz! Yo‘naltirilmoqda...');

      // Determine proper destination: admin, seller or requested callbackUrl
      let target = callbackUrl && callbackUrl !== '/login' && !callbackUrl.includes('/login') ? callbackUrl : '/';
      try {
        const sessionRes = await fetch('/api/auth/session');
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          const userRole = sessionData?.user?.role;
          if (userRole === 'ADMIN' && (target === '/' || target.includes('/login'))) {
            target = '/admin';
          } else if (userRole === 'SELLER' && (target === '/' || target.includes('/login'))) {
            target = '/seller/listings';
          }
        }
      } catch {}

      // Hard navigation ensures session cookies are sent immediately
      window.location.assign(target);
    } catch (err: any) {
      setErrorMsg(err.message || 'Kirishda xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    setIsGoogleLoading(true);
    signIn('google', { callbackUrl });
  };

  const handleQuickLogin = async (role: 'ADMIN' | 'SELLER', demoEmail: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await signIn('demo-quick-login', {
        role,
        email: demoEmail,
        redirect: false,
      });

      if (res?.error) {
        throw new Error('Kirish amalga oshmadi: ' + res.error);
      }

      setSuccessMsg('Muvaffaqiyatli kirdingiz! Yo‘naltirilmoqda...');
      window.location.assign(role === 'ADMIN' ? '/admin' : '/seller/listings');
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {/* Logo & Header */}
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black text-[#007AFF]">
            <SuspensionIcon className="h-8 w-8 text-[#007AFF]" strokeWidth={2.2} />
            <span className="text-[#1D1D1F]">Avto<span className="text-[#007AFF]">Poisk</span></span>
          </Link>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Tizimga xush kelibsiz!
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Avtomobil ehtiyot qismlari platformasi
          </p>
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Quick System/Demo Logins */}
        <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50/60 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
            ⚡ Tezkor tizimga kirish (Admin & Sotuvchi)
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isLoading || isGoogleLoading}
              onClick={() => handleQuickLogin('ADMIN', 'admin@avtopoisk.uz')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-300 bg-white px-2.5 py-2 text-xs font-bold text-orange-900 shadow-2xs hover:bg-blue-100/70 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#007AFF]" />
              <span>Super Admin</span>
            </button>
            <button
              type="button"
              disabled={isLoading || isGoogleLoading}
              onClick={() => handleQuickLogin('SELLER', 'seller@avtopoisk.uz')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-300 bg-white px-2.5 py-2 text-xs font-bold text-orange-900 shadow-2xs hover:bg-blue-100/70 disabled:opacity-50"
            >
              <Store className="h-3.5 w-3.5 text-[#007AFF]" />
              <span>Sotuvchi</span>
            </button>
          </div>
        </div>

        {/* Google OAuth Button */}
        <div className="mt-4">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading || isLoading}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-xs transition-all hover:bg-slate-50 disabled:opacity-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>Google orqali kirish</span>
          </button>
        </div>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200 dark:border-slate-800" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-3 text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              yoki Email (SMS-siz OTP)
            </span>
          </div>
        </div>

        {/* Email OTP Form */}
        {!isOtpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Email manzilingiz
              </label>
              <div className="relative mt-1">
                <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="masalan: alisher@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-11 pr-4 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-all hover:bg-blue-600 disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <span>Tasdiqlash kodini olish</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  6 xonali tasdiqlash kodi
                </label>
                <button
                  type="button"
                  onClick={() => setIsOtpSent(false)}
                  className="text-xs text-blue-500 hover:underline dark:text-blue-600"
                >
                  Emailni o‘zgartirish
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{email}</span> ga yuborildi
                {(email.endsWith('@avtopoisk.uz') || email === 'umarovbahtiyor53@gmail.com') && (
                  <span className="ml-2 font-mono text-[11px] font-bold text-[#007AFF]">
                    (Sinov kodi: 777777)
                  </span>
                )}
              </p>
              <div className="relative mt-2">
                <KeyRound className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-11 pr-4 text-center text-2xl font-mono font-bold tracking-[0.3em] text-slate-900 placeholder:tracking-normal placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || otp.length < 6}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 transition-all hover:bg-emerald-700 disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  <span>Kodni tasdiqlash va kirish</span>
                </>
              )}
            </button>

            <div className="text-center">
              {resendTimer > 0 ? (
                <span className="text-xs text-slate-500">
                  Kodni qayta yuborish: {resendTimer} soniya
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isLoading}
                  className="text-xs font-semibold text-blue-500 hover:underline dark:text-blue-600"
                >
                  Kodni qayta yuborish
                </button>
              )}
            </div>
          </form>
        )}

        {/* Security / Zero SMS Note */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Xavfsiz va bepul avtorizatsiya (Pullik SMS talab qilinmaydi)</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
