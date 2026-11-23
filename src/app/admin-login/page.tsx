'use client';

import { FormEvent, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LoaderCircle, ShieldCheck } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await signIn('admin-password', { email, password, redirect: false });
      if (!result?.ok || result.error) throw new Error('Admin login yoki parol noto‘g‘ri.');
      window.location.assign('/admin');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Admin hisobiga kirib bo‘lmadi.');
      setLoading(false);
    }
  }

  return <main className="grid min-h-[calc(100vh-8rem)] place-items-center bg-[#070d18] px-4 py-10 text-white">
    <section className="w-full max-w-md rounded-md border border-slate-700 bg-[#0D1625] p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded border border-blue-400/30 bg-blue-500/10 text-blue-300"><ShieldCheck size={22} /></span>
        <div><p className="text-xs font-semibold uppercase tracking-[.15em] text-blue-300">AvtoPoisk</p><h1 className="text-xl font-bold">Administrator kirishi</h1></div>
      </div>
      <p className="mb-5 text-sm leading-6 text-slate-300">Admin paneli uchun belgilangan yagona login va parolni kiriting.</p>
      {error && <p role="alert" className="mb-4 rounded border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">Admin login
          <input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} className="mt-1.5 h-11 w-full rounded border border-slate-600 bg-slate-950 px-3 text-sm text-white outline-none focus:border-blue-400" />
        </label>
        <label className="block text-sm font-medium">Parol
          <input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 h-11 w-full rounded border border-slate-600 bg-slate-950 px-3 text-sm text-white outline-none focus:border-blue-400" />
        </label>
        <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-60">
          {loading && <LoaderCircle size={17} className="animate-spin" />}{loading ? 'Tekshirilmoqda…' : 'Admin paneliga kirish'}
        </button>
      </form>
      <Link href="/" className="mt-5 inline-block text-xs text-slate-400 hover:text-white">Xaridor sahifasiga qaytish</Link>
    </section>
  </main>;
}
