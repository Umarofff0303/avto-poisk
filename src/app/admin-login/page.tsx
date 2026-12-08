'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';
import { TurnstileWidget } from '@/components/ui/TurnstileWidget';

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialEmail && !email) setEmail(initialEmail);
  }, [initialEmail, email]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await signIn('admin-password', {
        email: email.trim().toLowerCase(),
        password,
        turnstileToken: turnstileToken || '',
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setTurnstileReset((v) => v + 1);
        throw new Error('Admin login yoki parol noto‘g‘ri.');
      }
      window.location.assign('/admin');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Admin hisobiga kirib bo‘lmadi.');
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-[calc(100vh-8rem)] place-items-center bg-[#070d18] px-4 py-10 text-white">
      <section className="w-full max-w-md rounded-md border border-slate-700 bg-[#0D1625] p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded border border-blue-400/30 bg-blue-500/10 text-blue-300">
            <ShieldCheck size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-300">
              AvtoPoisk
            </p>
            <h1 className="text-xl font-bold">Administrator kirishi</h1>
          </div>
        </div>
        <p className="mb-5 text-sm leading-6 text-slate-300">
          Admin paneliga kirish uchun administrator emaili va parolini kiriting.
        </p>
        {error && (
          <p
            role="alert"
            aria-live="polite"
            className="mb-4 rounded border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200"
          >
            {error}
          </p>
        )}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium">
            Admin login (Email)
            <input
              type="email"
              required
              autoComplete="username"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="umarovbahtiyor53@gmail.com…"
              className="mt-1.5 h-11 w-full rounded border border-slate-600 bg-slate-950 px-3 text-sm text-white focus:border-blue-400 focus:outline-none"
            />
          </label>
          <div className="block text-sm font-medium">
            <label htmlFor="admin-password-input">Parol</label>
            <div className="relative mt-1.5">
              <input
                id="admin-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Administrator paroli…"
                className="h-11 w-full rounded border border-slate-600 bg-slate-950 pl-3 pr-11 text-sm text-white focus:border-blue-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                {showPassword ? (
                  <EyeOff size={16} aria-hidden="true" />
                ) : (
                  <Eye size={16} aria-hidden="true" />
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
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            {loading && <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Tekshirilmoqda…' : 'Admin paneliga kirish'}</span>
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between text-xs text-slate-400">
          <Link href="/" className="hover:text-white">
            Xaridor sahifasiga qaytish
          </Link>
          <Link href="/login" className="text-blue-300 hover:text-blue-200 hover:underline">
            Oddiy kirish (/login)
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center bg-[#070d18]">
          <LoaderCircle size={24} className="animate-spin text-blue-400" />
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
