'use client';

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { AdminSeller } from './types';

type Props = { account: AdminSeller | null; seller: boolean; cancel: () => void; saved: () => Promise<void> };

function useAccountForm({ account, seller, saved }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.password) delete fields.password;
    if (!fields.email) delete fields.email;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/admins', {
        method: account ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, id: account?.id, role: seller ? 'SELLER' : 'ADMIN' }),
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Hisob saqlanmadi.');
      form.reset();
      setVisible(false);
      await saved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Hisob saqlanmadi.');
    } finally { setBusy(false); }
  }
  return { submit, busy, error, visible, setVisible };
}

export function AdminAccountForm(props: Props) {
  const { account, seller, cancel } = props;
  const { submit, busy, error, visible, setVisible } = useAccountForm(props);
  const title = account ? 'Hisobni tahrirlash' : seller ? 'Sotuvchi qo‘shish' : 'Administrator qo‘shish';
  const Icon = account ? Pencil : UserPlus;
  return <form id="account-editor" method="post" onSubmit={submit} className="min-w-0 scroll-mt-36 rounded-lg border border-[var(--border)] bg-white p-5">
    <h2 className="mb-5 flex items-center gap-2 font-semibold"><Icon className="size-4" aria-hidden />{title}</h2>
    <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-medium">
      <label className="grid gap-2">Ism<Input name="name" defaultValue={account?.name ?? ''} required maxLength={100} autoComplete="off" /></label>
      <label className="grid gap-2">Elektron pochta<Input type="email" name="email" required={!account} defaultValue={account?.email ?? ''}
        readOnly={Boolean(account?.email)} autoComplete="off" className="read-only:bg-slate-50" /></label>
      {seller && <>
        <label className="grid gap-2">Telefon<Input name="phone" type="tel" defaultValue={account?.phone ?? ''} required={!account} minLength={7} maxLength={30} /></label>
        <label className="grid gap-2">Shartnoma raqami<Input name="contractNumber" defaultValue={account?.contractNumber ?? ''} required={!account} maxLength={80} /></label>
      </>}
      <div className="grid gap-2">
        <label htmlFor="account-password">{account ? 'Yangi parol' : 'Boshlang‘ich parol'}</label>
        <div className="relative">
          <Input id="account-password" name="password" type={visible ? 'text' : 'password'} required={!account} minLength={8} maxLength={256}
            autoComplete="new-password" className="pr-12" placeholder="Kamida 8 belgi" />
          <Button variant="ghost" aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'} onClick={() => setVisible(!visible)} className="absolute right-0 top-0 size-11 p-0">
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </Button>
        </div>
        {account && <p className="text-xs font-normal text-[var(--muted)]">Bo‘sh qoldirsangiz, parol o‘zgarmaydi.</p>}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button type="submit">{busy ? 'Saqlanmoqda…' : account ? 'Saqlash' : title}</Button>
        {account && <Button variant="secondary" onClick={cancel}>Bekor qilish</Button>}</div>
    </fieldset>
  </form>;
}
