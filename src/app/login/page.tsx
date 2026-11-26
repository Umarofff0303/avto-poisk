'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import Link from 'next/link';
import { Mail, KeyRound, ArrowRight, ShieldCheck, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedCallbackUrl = searchParams.get('callbackUrl') || '/';
  const callbackUrl = requestedCallbackUrl.startsWith('/') && !requestedCallbackUrl.startsWith('//')
    ? requestedCallbackUrl
    : '/';
  const { data: session, status } = useSession();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  // Surface OAuth and Auth.js redirect errors to the user
  useEffect(() => {
    const error = searchParams.get('error');
    if (!error) return;
    if (error === 'OAuthAccountNotLinked') {
      setErrorMsg('Ushbu email boshqa usul orqali ro‘yxatdan o‘tgan. Avval email orqali kiring.');
    } else if (error === 'AccessDenied') {
      setErrorMsg('Kirish rad etildi. Ushbu hisob bilan tizimga kirish huquqi yo‘q.');
    } else if (error === 'OAuthSignin' || error === 'OAuthCallback') {
      setErrorMsg('Google orqali kirishda xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
    } else if (error === 'Configuration') {
      setErrorMsg('Server autentifikatsiya sozlamalarida xatolik bor.');
    } else {
      setErrorMsg(`Kirishda xatolik yuz berdi (${error})`);
    }
  }, [searchParams]);

  // If already logged in, redirect based on role or callbackUrl
  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      if (callbackUrl && callbackUrl !== '/' && !callbackUrl.includes('/login')) {
        router.push(callbackUrl);
      } else {
        const role = (session.user as any)?.role;
        if ((session.user as any)?.authMethod === 'admin-password') {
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
      setSuccessMsg(data.message || 'Kod emailingizga yuborildi. Xat ko‘rinmasa, Spam/Junk papkasini tekshiring.');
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
        throw new Error('Tasdiqlash kodi noto‘g‘ri yoki muddati o‘tgan. Iltimos, qayta urinib ko‘ring.');
      }

      setSuccessMsg('Muvaffaqiyatli kirdingiz! Yo‘naltirilmoqda...');

      // Determine proper destination: admin, seller or requested callbackUrl
      let target = callbackUrl && callbackUrl !== '/login' && !callbackUrl.includes('/login') ? callbackUrl : '/';
      try {
        const sessionRes = await fetch('/api/auth/session');
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          const userRole = sessionData?.user?.role;
          if (sessionData?.user?.authMethod === 'admin-password' && (target === '/' || target.includes('/login'))) {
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

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {/* Logo & Header */}
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black text-[var(--accent)]">
            <SuspensionIcon className="h-8 w-8 text-[var(--accent)]" strokeWidth={2.2} />
            <span className="text-[#1D1D1F]">Avto<span className="text-[var(--accent)]">Poisk</span></span>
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

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isGoogleLoading || isLoading}
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-md border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700  hover:bg-slate-50 disabled:opacity-50"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.93l-3.88-3.05c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.26v3.11A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.22a7.2 7.2 0 0 1 0-4.44V6.67H1.26a12 12 0 0 0 0 10.66l4.01-3.11z" />
            <path fill="#EA4335" d="M12 4.83c1.77 0 3.36.61 4.61 1.82l3.45-3.45C17.95 1.22 15.24 0 12 0A12 12 0 0 0 1.26 6.67l4.01 3.11C6.22 6.94 8.87 4.83 12 4.83z" />
          </svg>
          <span>{isGoogleLoading ? 'Google orqali ulanmoqda…' : 'Google orqali kirish'}</span>
        </button>
        <div className="my-4 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />yoki email orqali<span className="h-px flex-1 bg-slate-200" /></div>

        {/* Email OTP Form */}
        {!isOtpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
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
                  className="w-full rounded-md border border-[var(--border)] bg-white py-2.5 pl-11 pr-4 text-sm text-[var(--foreground)] placeholder-slate-400 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 text-sm font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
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
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                  6 xonali tasdiqlash kodi
                </label>
                <button
                  type="button"
                  onClick={() => setIsOtpSent(false)}
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  Emailni o‘zgartirish
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{email}</span> ga yuborildi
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
                  className="w-full rounded-md border border-[var(--border)] bg-white py-3 pl-11 pr-4 text-center font-mono text-2xl font-bold tracking-[0.3em] text-[var(--foreground)] placeholder:tracking-normal placeholder-slate-400 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || otp.length < 6}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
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
                  Kodni qayta yuborish: <span className="font-mono tabular-nums">{resendTimer}</span> soniya
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isLoading}
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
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
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
