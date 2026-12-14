'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { ChevronDown, LogOut, Settings, ShieldCheck, Store, User } from 'lucide-react';
import { useIsTelegram } from '@/context/TelegramContext';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';

const menuLink = 'block rounded px-3 py-2.5 text-sm text-[#667085] hover:bg-slate-100 hover:text-[#182230]';
const buyerMenuLink = 'block rounded px-3 py-2.5 text-sm text-[#667085] hover:bg-[#F0F2F5] hover:text-[#182230]';
const control = 'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded text-sm font-semibold text-[#182230] hover:bg-slate-100';
const buyerControl = 'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded text-sm font-semibold text-[#182230] hover:bg-[#F0F2F5]';

function NavDropdown({ label, icon, children, seller = false, buyer = false }: { label: string; icon: ReactNode; children: ReactNode; seller?: boolean; buyer?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  return <div ref={root} className={seller ? 'relative hidden md:block' : 'relative'}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
    <button type="button" ref={trigger} aria-label={label} aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(value => !value)} className={`${buyer ? buyerControl : control} ${seller ? 'px-2' : `w-11 border ${buyer ? 'border-[#E2E5EA] hover:border-[#CBD1DA]' : 'border-[#E2E5EA] hover:border-[#D1D1D6]'} sm:w-auto sm:px-3`}`}>
      {icon}<span className={seller ? 'hidden lg:inline' : 'hidden sm:inline'}>{label}</span><ChevronDown size={13} aria-hidden="true" className={`hidden md:block ${open ? 'rotate-180' : ''}`} />
    </button>
    <div id={id} hidden={!open} onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest('a')) {
        setOpen(false);
        trigger.current?.focus();
      }
    }} className="absolute right-0 top-full z-50 mt-1.5 w-52 max-w-[calc(100vw-24px)] rounded border border-[#E2E5EA] bg-white p-1 shadow-sm">
      {open && children}
    </div>
  </div>;
}

function SellerWalletLink() {
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/seller/billing-status', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) return;
        const { balanceUzs } = await response.json();
        if (!controller.signal.aborted && typeof balanceUzs === 'number' && Number.isFinite(balanceUzs)) setBalance(balanceUzs);
      }).catch(() => { /* The wallet remains accessible if the balance is temporarily unavailable. */ });
    return () => controller.abort();
  }, []);
  return <Link href="/seller/wallet" className={menuLink}>Hamyon{balance !== null && <span className="mt-0.5 block font-mono text-xs tabular-nums">{balance.toLocaleString('uz-UZ')} UZS</span>}</Link>;
}

export function UserNav({ user, role, adminWorkspace = false, sellerWorkspace = false, buyerWorkspace = false, loading }: { user?: { name?: string | null }; role?: string; adminWorkspace?: boolean; sellerWorkspace?: boolean; buyerWorkspace?: boolean; loading: boolean }) {
  const isTma = useIsTelegram();
  const isAdmin = role === 'ADMIN';
  const seller = role === 'SELLER';
  return <>
    {!adminWorkspace && !sellerWorkspace && !buyerWorkspace && !isAdmin && <NavDropdown seller label={seller ? 'Kabinet' : 'Sotuvchilar uchun'} icon={<Store size={16} aria-hidden="true" />}>
      {seller ? <>
        <Link href="/seller/listings" className={menuLink}>Mening e’lonlarim</Link>
        <Link href="/seller/listings/new" className={menuLink}>E’lon berish</Link>
        <Link href="/seller/location" className={menuLink}>Lokatsiya (Yandex link)</Link>
        <Link href="/seller/profile" className={menuLink}>Do‘kon manzili</Link>
        <Link href="/seller/import" className={menuLink}>Ommaviy yuklash</Link>
        <SellerWalletLink />
      </> : <Link href="/seller/register" className={menuLink}>Do‘kon ochish</Link>}
    </NavDropdown>}
    {loading ? <span role="status" aria-label="Profil yuklanmoqda" className="h-11 w-8 rounded bg-slate-100 sm:w-20" />
      : adminWorkspace ? <NavDropdown label={user?.name?.trim() || 'Admin'} icon={<Settings size={16} aria-hidden="true" />}>
        <div className="mb-1 border-b border-[#E2E5EA] px-3 py-2">
          <p className="truncate text-sm font-bold text-[#182230]">{user?.name || 'Administrator'}</p>
          <p className="text-xs text-[#667085]">Administrator</p>
        </div>
        <Link href="/admin" className={menuLink}>Boshqaruv paneli</Link>
        <Link href="/" className={menuLink}>Xaridor bozori</Link>
        <Link href="/profile" className={menuLink}>Mening profilim</Link>
        <button type="button" onClick={() => void signOut({ callbackUrl: '/' })} className="mt-1 flex w-full items-center gap-2 border-t border-[#E2E5EA] px-3 py-2.5 text-sm text-red-700 hover:bg-red-50"><LogOut size={15} aria-hidden="true" />Chiqish</button>
      </NavDropdown>
      : !user ? <Link href="/login" aria-label="Kirish" className={`${control} w-11 border border-[#E2E5EA] hover:border-[#D1D1D6] sm:w-auto sm:px-3`}><User size={16} aria-hidden="true" /><span className="hidden sm:inline">Kirish</span></Link>
      : <NavDropdown label="Profil" icon={<User size={16} aria-hidden="true" />} buyer={buyerWorkspace}>
        <div className={`mb-1 border-b px-3 py-2 ${buyerWorkspace ? 'border-[#E2E5EA]' : 'border-[#E2E5EA]'}`}><p className="truncate text-sm font-bold">{user.name || 'Profil'}</p><p className={`text-xs ${buyerWorkspace ? 'text-[#667085]' : 'text-[#667085]'}`}>{isAdmin ? buyerWorkspace ? 'Admin' : 'Administrator' : seller ? 'Sotuvchi' : 'Xaridor'}</p></div>
        {isAdmin && <Link href="/admin" className="flex items-center gap-2 rounded px-3 py-2.5 text-sm font-semibold text-[var(--accent-hover)] hover:bg-[var(--accent-soft)]"><ShieldCheck size={15} aria-hidden="true" />Admin paneli</Link>}
        <Link href="/profile" className={buyerWorkspace ? buyerMenuLink : menuLink}>Mening profilim</Link>
        {!isAdmin && <Link href="/requests" className={buyerWorkspace ? buyerMenuLink : menuLink}>{seller ? 'Mijoz so‘rovlari' : 'So‘rovlarim'}</Link>}
        {buyerWorkspace && !isAdmin && <button type="button" onClick={() => window.dispatchEvent(new Event('avtopoisk-help'))} className={`${buyerMenuLink} w-full text-left`}>AI yordamchi</button>}
        {buyerWorkspace && <div className="border-t border-[#E2E5EA] px-3 py-2.5"><p className="mb-1 text-xs font-semibold text-[#52647A]">Narxlarni ko‘rsatish</p><p className="mb-2 text-[11px] leading-4 text-[#667085]">Bu tanlov faqat ko‘rsatiladigan narxni o‘zgartiradi.</p><CurrencyToggle variant="buyer" /></div>}
        {buyerWorkspace && seller && <Link href="/seller/listings" className={buyerMenuLink}>Sotuvchi kabineti</Link>}
        {buyerWorkspace && !seller && !isAdmin && <Link href="/seller/register" className={buyerMenuLink}>Sotuvchi bo‘lish</Link>}
        {!isTma && <button type="button" onClick={() => void signOut({ callbackUrl: '/' })} className="mt-1 flex w-full items-center gap-2 border-t border-[#E2E5EA] px-3 py-2.5 text-sm text-red-700 hover:bg-red-50"><LogOut size={15} aria-hidden="true" />Chiqish</button>}
      </NavDropdown>}
  </>;
}
