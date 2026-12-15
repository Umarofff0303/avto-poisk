'use client';

import { useState, type FormEvent } from 'react';
import { getSession, signIn } from 'next-auth/react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TurnstileWidget } from '@/components/ui/TurnstileWidget';

function useBotLogin() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const botInitData = telegramWebApp()?.initData;
    if (!botInitData || busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await signIn('user-password', {
        email: fields.get('email'), password: fields.get('password'), botInitData,
        turnstileToken: challenge || '', redirect: false,
      });
      if (!result?.ok || result.error) {
        setError('Login, parol va hisob rolini tekshiring. Telegram boshqa hisobga ulangan bo‘lsa, botda /unlink orqali uzing va /login ni qayta oching.');
        return;
      }
      const session = await getSession();
      if (session?.user?.role === 'ADMIN') window.location.replace('/admin');
      else if (session?.user?.role === 'SELLER') window.location.replace('/seller/listings');
      else setError('Botga qayting va /start ni bosing.');
    } catch {
      setError('Ulanishda xatolik. Qayta urinib ko‘ring.');
    } finally {
      setBusy(false);
      setChallenge(null);
      setReset(value => value + 1);
    }
  }
  return { busy, error, submit, reset, setChallenge };
}

export default function BotConnectPage() {
  const telegram = useIsTelegram();
  const [visible, setVisible] = useState(false);
  const login = useBotLogin();
  return <main className="grid min-h-dvh place-items-center bg-slate-50 p-4">
    <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]"><LockKeyhole size={18} />AvtoPoisk</div>
      <h1 className="mt-4 text-xl font-semibold">Telegram hisobini ulash</h1>
      <p className="mt-2 text-sm text-slate-600">{telegram ? 'Admin yoki sotuvchi sifatida saytdagi email va parolingiz bilan kiring.' : 'Telegram botida /login buyrug‘ini oching.'}</p>
      {telegram && <form method="post" onSubmit={login.submit} className="mt-6 grid gap-4 text-sm font-medium">
        <label className="grid gap-2">Email<Input name="email" required type="email" autoComplete="username" /></label>
        <div className="grid gap-2"><label htmlFor="bot-password">Parol</label>
          <div className="relative">
            <Input id="bot-password" name="password" required type={visible ? 'text' : 'password'} autoComplete="current-password" className="pr-12" />
            <Button variant="ghost" className="absolute right-0 top-0 size-11 p-0" aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </Button>
          </div>
        </div>
        <TurnstileWidget onTokenChange={login.setChallenge} resetTrigger={login.reset} />
        {login.error && <p role="alert" className="text-sm text-red-700">{login.error}</p>}
        <Button type="submit" disabled={login.busy}>{login.busy ? 'Ulanmoqda…' : 'Ulash va kirish'}</Button>
      </form>}
    </section>
  </main>;
}
