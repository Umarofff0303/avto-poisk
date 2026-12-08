'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { TurnstileWidget } from '@/components/ui/TurnstileWidget';

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthScreen({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  const requestedCallbackUrl = searchParams.get('callbackUrl') || '/';
  const callbackUrl =
    requestedCallbackUrl.startsWith('/') && !requestedCallbackUrl.startsWith('//')
      ? requestedCallbackUrl
      : '/';

  const urlMode: AuthMode = searchParams.get('mode') === 'register' ? 'register' : initialMode;

  const [mode, setMode] = useState<AuthMode>(urlMode);

  // Shared email + Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Registration state (OTP-free: Name + Email + Phone + Password)
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('+998');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Forgot Password recovery state (Email + Phone match -> AVTOPOISK sends code -> New Password)
  const [forgotPhone, setForgotPhone] = useState('+998');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtp, setForgotOtp] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Feedback & timers
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [adminRedirectHint, setAdminRedirectHint] = useState(false);
  const [registerSwitchHint, setRegisterSwitchHint] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  useEffect(() => {
    setMode(urlMode);
  }, [urlMode]);

  useEffect(() => {
    const error = searchParams.get('error');
    if (!error) return;
    if (error === 'OAuthAccountNotLinked') {
      setErrorMsg('Ushbu email boshqa usul orqali ro‘yxatdan o‘tgan. Email va parol bilan kiring.');
    } else if (error === 'AccessDenied') {
      setErrorMsg(
        'Kirish rad etildi. Agar bu Administrator hisobi bo‘lsa, Administrator kirish sahifasidan (/admin-login) parolingiz bilan kiring.'
      );
      setAdminRedirectHint(true);
    } else if (error === 'OAuthSignin' || error === 'OAuthCallback') {
      setErrorMsg('Google orqali kirishda xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
    } else if (error === 'Configuration') {
      setErrorMsg('Server autentifikatsiya sozlamalarida xatolik bor.');
    } else {
      setErrorMsg(`Kirishda xatolik yuz berdi (${error})`);
    }
  }, [searchParams]);

  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      if (callbackUrl && callbackUrl !== '/' && !callbackUrl.includes('/login')) {
        router.push(callbackUrl);
      } else {
        const userRole = (session.user as { role?: string })?.role;
        if ((session.user as { authMethod?: string })?.authMethod === 'admin-password') {
          router.push('/admin');
        } else if (userRole === 'SELLER') {
          router.push('/seller/listings');
        } else {
          router.push('/');
        }
      }
    }
  }, [status, session, router, callbackUrl]);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Telegram Mini App auto-login
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (window as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData
    ) {
      const initData = (window as { Telegram?: { WebApp?: { initData?: string } } }).Telegram
        ?.WebApp?.initData;
      if (initData && status === 'unauthenticated') {
        setIsLoading(true);
        signIn('telegram-initdata', { initData, redirect: false })
          .then((res) => {
            if (res?.ok) router.push(callbackUrl);
          })
          .catch(() => {})
          .finally(() => setIsLoading(false));
      }
    }
  }, [status, callbackUrl, router]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setAdminRedirectHint(false);
    setRegisterSwitchHint(false);
  };

  const resolveDestination = async () => {
    let target =
      callbackUrl && callbackUrl !== '/login' && !callbackUrl.includes('/login')
        ? callbackUrl
        : '/';
    try {
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.ok) {
        const sessionData = await sessionRes.json();
        const userRole = sessionData?.user?.role;
        if (
          sessionData?.user?.authMethod === 'admin-password' &&
          (target === '/' || target.includes('/login'))
        ) {
          target = '/admin';
        } else if (userRole === 'SELLER' && (target === '/' || target.includes('/login'))) {
          target = '/seller/listings';
        }
      }
    } catch {
      /* Fallback to default target if session endpoint is slow. */
    }
    return target;
  };

  // 1. Password Login
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Iltimos, to‘g‘ri email manzilini kiriting');
      return;
    }
    if (!password) {
      setErrorMsg('Iltimos, parolingizni kiriting');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setAdminRedirectHint(false);
    setRegisterSwitchHint(false);

    try {
      const res = await signIn('user-password', {
        email: cleanEmail,
        password,
        turnstileToken: turnstileToken || '',
        redirect: false,
      });

      if (res?.error) {
        setTurnstileReset((v) => v + 1);
        setRegisterSwitchHint(true);
        throw new Error(
          'Email yoki parol noto‘g‘ri. Akkauntingiz bo‘lmasa «Ro‘yxatdan o‘tish» orqali oching (Administrator bo‘lsangiz /admin-login orqali kiring).'
        );
      }

      setSuccessMsg('Muvaffaqiyatli kirdingiz! Yo‘naltirilmoqda…');
      const target = await resolveDestination();
      window.location.assign(target);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Direct OTP-free Account Creation (with Phone + Password)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (regName.trim().length < 2) {
      setErrorMsg('Ismingiz kamida 2 ta harfdan iborat bo‘lishi kerak');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('To‘g‘ri email manzilini kiriting');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Parolni tiklash uchun to‘g‘ri telefon raqamini kiriting (+998901234567)');
      return;
    }
    if (regPassword.length < 8) {
      setErrorMsg('Parol kamida 8 ta belgidan iborat bo‘lishi kerak');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Parol va tasdiqlash paroli mos kelmadi');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setAdminRedirectHint(false);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: cleanEmail,
          phone: regPhone.trim(),
          password: regPassword,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setTurnstileReset((v) => v + 1);
        if (data.redirectTo === '/admin-login') setAdminRedirectHint(true);
        throw new Error(data.error || 'Ro‘yxatdan o‘tishda xatolik yuz berdi');
      }

      toast.success('Akkaunt ochildi! Endi tizimga kiring.');
      setRegPassword('');
      setRegConfirmPassword('');
      setPassword('');
      setMode('login');
      setSuccessMsg(
        data.message || 'Akkauntingiz yaratildi! Endi email va parolingiz bilan tizimga kiring.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Forgot Password Step 1: Match Email + Phone -> AVTOPOISK sends code
  const handleSendRecoveryCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('To‘g‘ri email (login) manzilini kiriting');
      return;
    }
    if (forgotPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Hisobingizga biriktirilgan telefon raqamini to‘liq kiriting');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setAdminRedirectHint(false);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          phone: forgotPhone.trim(),
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setTurnstileReset((v) => v + 1);
        if (data.redirectTo === '/admin-login') setAdminRedirectHint(true);
        throw new Error(data.error || 'Ma’lumotlarni tekshirishda xatolik yuz berdi');
      }

      setForgotOtpSent(true);
      setResendTimer(60);
      setSuccessMsg(
        data.message ||
          'Login va telefon raqami mos keldi! AVTOPOISK nomidan emailingizga 6 xonali kod yuborildi.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Forgot Password Step 2: Verify Code + Save New Password
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotOtp.trim().length < 6) {
      setErrorMsg('Emailingizga AVTOPOISK dan kelgan 6 xonali kodni kiriting');
      return;
    }
    if (newResetPassword.length < 8) {
      setErrorMsg('Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg('Yangi parol va tasdiqlash paroli mos kelmadi');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          phone: forgotPhone.trim(),
          otp: forgotOtp.trim(),
          newPassword: newResetPassword,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setTurnstileReset((v) => v + 1);
        throw new Error(data.error || 'Parolni yangilashda xatolik yuz berdi');
      }

      toast.success('Parolingiz yangilandi! Endi kiring.');
      setForgotOtpSent(false);
      setForgotOtp('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setPassword('');
      setMode('login');
      setSuccessMsg(
        data.message || 'Parolingiz muvaffaqiyatli yangilandi! Endi yangi parol bilan tizimga kiring.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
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
      <div className="w-full max-w-md rounded-md border border-[#E5E5EA] bg-white p-6 shadow-sm sm:p-8">
        {/* Logo & Header */}
        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-2xl font-black text-[var(--accent)]"
          >
            <SuspensionIcon
              className="h-8 w-8 text-[var(--accent)]"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <span className="text-[#1D1D1F]">
              Avto<span className="text-[var(--accent)]">Poisk</span>
            </span>
          </Link>
          <h1 className="mt-4 text-xl font-bold text-[#1D1D1F]">
            {mode === 'login'
              ? 'Tizimga kirish'
              : mode === 'register'
                ? 'Yangi akkaunt ochish'
                : 'Parolni tiklash'}
          </h1>
          <p className="mt-1 text-sm text-[#86868B]">
            {mode === 'login'
              ? 'Email va parol yoki Google orqali hisobingizga kiring'
              : mode === 'register'
                ? 'Avval akkaunt yarating (kodsiz), so‘ng parol bilan kiring'
                : 'Login va telefon raqamingiz mos kelsa, AVTOPOISK emailingizga tiklash kodini yuboradi'}
          </p>
        </div>

        {/* Mode Tabs: Kirish | Ro'yxatdan o'tish */}
        {mode !== 'forgot' && (
          <div
            role="tablist"
            aria-label="Autentifikatsiya bo‘limlari"
            className="mt-5 grid grid-cols-2 gap-1 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-10 rounded px-3 text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#1D1D1F] shadow-sm'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              Kirish
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-10 rounded px-3 text-xs font-bold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#1D1D1F] shadow-sm'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              Ro‘yxatdan o‘tish
            </button>
          </div>
        )}

        {/* Notifications */}
        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="mt-4 space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            {adminRedirectHint && (
              <Link
                href={`/admin-login${email ? `?email=${encodeURIComponent(email.trim().toLowerCase())}` : ''}`}
                className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Administrator kirish sahifasiga o‘tish</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
            {registerSwitchHint && mode === 'login' && (
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-3 py-1.5 text-[11px] font-bold text-red-800 hover:bg-red-50"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ro‘yxatdan o‘tish bo‘limiga o‘tish</span>
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAB 1: KIRISH */}
        {mode === 'login' && (
          <div className="mt-5 space-y-4">
            <form onSubmit={handlePasswordLogin} className="space-y-3.5">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                >
                  Email (Login)
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    placeholder="masalan: alisher@gmail.com…"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-[#1D1D1F]"
                  >
                    Parol
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOtpSent(false);
                      switchMode('forgot');
                    }}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Parolni unutdingizmi?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Parolingizni kiriting…"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-11 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[#86868B] hover:bg-slate-100 hover:text-[#1D1D1F]"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <TurnstileWidget
                onTokenChange={setTurnstileToken}
                resetTrigger={turnstileReset}
              />

              <button
                type="submit"
                disabled={isLoading || isGoogleLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded bg-[var(--accent)] px-4 text-sm font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Kirilmoqda…</span>
                  </>
                ) : (
                  <>
                    <span>Tizimga kirish</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-[#86868B]">
              <span className="h-px flex-1 bg-[#E5E5EA]" />
              <span>yoki</span>
              <span className="h-px flex-1 bg-[#E5E5EA]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isGoogleLoading || isLoading}
              className="flex h-11 w-full items-center justify-center gap-3 rounded border border-[#D1D1D6] bg-white px-4 text-sm font-semibold text-[#1D1D1F] hover:bg-slate-50 disabled:opacity-50"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.08 7.95-2.93l-3.88-3.05c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.26v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.22a7.2 7.2 0 0 1 0-4.44V6.67H1.26a12 12 0 0 0 0 10.66l4.01-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.83c1.77 0 3.36.61 4.61 1.82l3.45-3.45C17.95 1.22 15.24 0 12 0A12 12 0 0 0 1.26 6.67l4.01 3.11C6.22 6.94 8.87 4.83 12 4.83z"
                />
              </svg>
              <span>{isGoogleLoading ? 'Google orqali ulanmoqda…' : 'Google orqali kirish'}</span>
            </button>
          </div>
        )}

        {/* TAB 2: RO'YXATDAN O'TISH (Direct OTP-free account creation) */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Ismingiz
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  placeholder="Masalan: Alisher Karimov…"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Email manzilingiz (Login)
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="masalan: alisher@gmail.com…"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Telefon raqamingiz (parolni tiklash uchun)
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="reg-phone"
                  name="tel"
                  type="tel"
                  required
                  autoComplete="tel"
                  spellCheck={false}
                  placeholder="+998 90 123 45 67…"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 font-mono text-sm tabular-nums text-[#1D1D1F] placeholder:font-sans placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Parol yarating (kamida 8 belgi)
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="reg-password"
                  name="new-password"
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Kamida 8 ta belgi…"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-11 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((prev) => !prev)}
                  aria-label={showRegPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[#86868B] hover:bg-slate-100 hover:text-[#1D1D1F]"
                >
                  {showRegPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
              >
                Parolni tasdiqlang
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="reg-confirm-password"
                  name="confirm-password"
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Parolni qayta kiriting…"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <TurnstileWidget
              onTokenChange={setTurnstileToken}
              resetTrigger={turnstileReset}
            />

            <button
              type="submit"
              disabled={isLoading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded bg-[var(--accent)] px-4 text-sm font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Akkaunt yaratilmoqda…</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Akkaunt ochish</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* MODE 3: PAROLNI TIKLASH (Email + Telefon mos kelsa -> AVTOPOISK kod yuboradi) */}
        {mode === 'forgot' && (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kirishga qaytish</span>
            </button>

            {!forgotOtpSent ? (
              <form onSubmit={handleSendRecoveryCode} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                  >
                    Email (Login)
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                      aria-hidden="true"
                    />
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      spellCheck={false}
                      placeholder="masalan: alisher@gmail.com…"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="forgot-phone"
                    className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                  >
                    Hisobga biriktirilgan telefon raqami
                  </label>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                      aria-hidden="true"
                    />
                    <input
                      id="forgot-phone"
                      name="tel"
                      type="tel"
                      required
                      autoComplete="tel"
                      spellCheck={false}
                      placeholder="+998 90 123 45 67…"
                      value={forgotPhone}
                      onChange={(e) => setForgotPhone(e.target.value)}
                      className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 font-mono text-sm tabular-nums text-[#1D1D1F] placeholder:font-sans placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <TurnstileWidget
                  onTokenChange={setTurnstileToken}
                  resetTrigger={turnstileReset}
                />

                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded bg-[var(--accent)] px-4 text-sm font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Tekshirilmoqda…</span>
                    </>
                  ) : (
                    <>
                      <span>Tekshirish va AVTOPOISK kodi olish</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="forgot-otp-code"
                      className="block text-xs font-semibold text-[#1D1D1F]"
                    >
                      AVTOPOISK dan kelgan 6 xonali kod
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOtpSent(false)}
                      className="text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Ma’lumotni o‘zgartirish
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <KeyRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#86868B]"
                      aria-hidden="true"
                    />
                    <input
                      id="forgot-otp-code"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      spellCheck={false}
                      required
                      maxLength={6}
                      placeholder="123456"
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                      className="h-12 w-full rounded border border-[#D1D1D6] bg-white pl-11 pr-4 text-center font-mono text-xl font-bold tracking-[0.3em] text-[#1D1D1F] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                  >
                    Yangi parol (kamida 8 belgi)
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reset-new-password"
                      name="new-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Kamida 8 ta belgi…"
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-11 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((v) => !v)}
                      aria-label={showResetPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[#86868B] hover:bg-slate-100 hover:text-[#1D1D1F]"
                    >
                      {showResetPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                  >
                    Yangi parolni tasdiqlang
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                      aria-hidden="true"
                    />
                    <input
                      id="reset-confirm-password"
                      name="confirm-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Parolni qayta kiriting…"
                      value={confirmResetPassword}
                      onChange={(e) => setConfirmResetPassword(e.target.value)}
                      className="h-11 w-full rounded border border-[#D1D1D6] bg-white pl-10 pr-3 text-sm text-[#1D1D1F] placeholder-[#86868B] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || forgotOtp.length < 6}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Parolni yangilash</span>
                    </>
                  )}
                </button>

                <div className="text-center text-xs">
                  {resendTimer > 0 ? (
                    <span className="text-[#86868B]">
                      Qayta yuborish: <span className="font-mono tabular-nums">{resendTimer}</span>s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSendRecoveryCode()}
                      disabled={isLoading}
                      className="font-semibold text-[var(--accent)] hover:underline"
                    >
                      Kodni qayta yuborish
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {/* Footer links & Security note */}
        <div className="mt-6 space-y-2 border-t border-[#E5E5EA] pt-4 text-center">
          <div className="text-xs text-[#86868B]">
            Admin panelga kirish kerakmi?{' '}
            <Link
              href="/admin-login"
              className="font-semibold text-[var(--accent)] hover:underline"
            >
              Administrator kirishi
            </Link>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#86868B]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Shifrlangan parol va xavfsiz avtorizatsiya</span>
          </div>
        </div>
      </div>
    </div>
  );
}
