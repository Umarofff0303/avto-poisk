'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CarFront, ClipboardList, MapPin, Plus, Search, Send, ShieldCheck, Store, User } from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { useIsTelegram } from '@/context/TelegramContext';
import { useMobileKeyboardOpen } from '@/hooks/useMobileKeyboardOpen';
import { useCatalog } from '@/context/CatalogContext';
import { Footer } from '@/components/layout/Footer';
import { AiChatWidget } from '@/components/ai/AiChatWidget';
import { CurrencyToggle } from './CurrencyToggle';
import { UserNav } from './UserNav';
import { Button } from './Button';
import { CatalogSearch } from '@/components/search/CatalogSearch';
import { usePartList } from '@/context/PartListContext';
import { SellerCabinetShell } from '@/components/seller/SellerCabinetShell';
import { BuyerMarketplaceShell } from '@/components/buyer/BuyerMarketplaceShell';

export function MarketplaceShell({ children, telegramHref }: { children: React.ReactNode; telegramHref: string | null }) {
  const isTma = useIsTelegram();
  const keyboardOpen = useMobileKeyboardOpen(isTma);
  const { openRequest } = useCatalog();
  const { items: partListItems } = usePartList();
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = role === 'ADMIN';
  const adminWorkspace = isAdmin && pathname.startsWith('/admin');
  const sellerAccess = role === 'SELLER' || isAdmin;
  const sellerWorkspace = pathname.startsWith('/seller') && pathname !== '/seller/register' && (sellerAccess || status === 'loading');
  const sellerRequestDetail = role === 'SELLER' && pathname.startsWith('/requests/');
  const buyerRoute = pathname === '/' || pathname === '/catalog' || pathname.startsWith('/listings/')
    || pathname === '/requests' || pathname.startsWith('/requests/') || pathname === '/garage'
    || pathname === '/parts-list' || pathname === '/profile' || pathname === '/login' || pathname === '/register';
  const links = [
    { href: '/', label: 'Qidiruv', Icon: Search, active: pathname === '/' || pathname.startsWith('/listings/') },
    { href: '/requests', label: 'So‘rovlarim', Icon: ClipboardList, active: pathname.startsWith('/requests') },
    { href: sellerAccess ? '/seller/listings' : '/seller/register', label: sellerAccess ? 'Kabinet' : 'Sotuvchi', Icon: Store, active: pathname.startsWith('/seller') },
    { href: '/profile', label: 'Profil', Icon: User, active: pathname === '/profile' || pathname === '/login' },
    { href: '/parts-list', label: 'Avto ro‘yxat', Icon: CarFront, active: pathname === '/parts-list' },
  ];

  if (sellerWorkspace || sellerRequestDetail) return <SellerCabinetShell>{children}</SellerCabinetShell>;
  if (buyerRoute && !adminWorkspace) return <BuyerMarketplaceShell telegramHref={telegramHref}>{children}</BuyerMarketplaceShell>;

  return <>
    <header className={`catalog-header sticky top-0 z-40 border-b border-[#E2E5EA] bg-white text-[#182230] ${isTma ? 'pt-[var(--app-safe-top)]' : ''}`}>
      <div className={adminWorkspace ? 'flex h-[56px] w-full items-center gap-3 px-4 sm:px-6' : 'catalog-width flex h-[60px] items-center gap-1 sm:gap-3'}>
        {adminWorkspace ? <>
          <Link href="/admin" aria-label="AvtoPoisk admin paneli" className="inline-flex shrink-0 items-center gap-2 font-display text-lg font-bold text-[#182230]">
            <SuspensionIcon aria-hidden="true" strokeWidth={2.2} className="size-6 text-[var(--accent)]" />
            <span>Avto<span className="text-[var(--accent)]">Poisk</span></span>
            <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-hover)]">Admin</span>
          </Link>
          <div className="hidden items-center gap-1 border-l border-[#E2E5EA] pl-3 sm:flex">
            <Link href="/" className="inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-semibold text-[#667085] hover:bg-slate-100 hover:text-[#182230]">
              <Search size={14} aria-hidden="true" />
              <span>Katalog</span>
            </Link>
            <Link href="/seller/listings" className="inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-semibold text-[#667085] hover:bg-slate-100 hover:text-[#182230]">
              <Store size={14} aria-hidden="true" />
              <span>Sotuvchi kabineti</span>
            </Link>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <UserNav key={pathname} user={session?.user} role={role} adminWorkspace loading={status === 'loading'} />
          </div>
        </> : <>
        <Link href={sellerAccess ? '/seller/listings' : '/'} aria-label={sellerAccess ? 'AvtoPoisk sotuvchi kabineti' : 'AvtoPoisk bosh sahifa'} className="inline-flex shrink-0 items-center gap-1 rounded font-display text-[19px] font-bold leading-none tracking-[-0.05em] sm:gap-1.5 sm:text-2xl">
          <SuspensionIcon aria-hidden="true" strokeWidth={2.2} className="size-5 text-[var(--accent)] sm:size-7" />
          <span>Avto<span className="text-[var(--accent)]">Poisk</span></span>
          {sellerAccess && <span className="ml-1 rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">{isAdmin ? 'Admin' : 'Sotuvchi'}</span>}
        </Link>
        {pathname === '/' && <div className="hidden min-w-0 flex-1 xl:block"><CatalogSearch className="mx-auto max-w-2xl" /></div>}
        {pathname !== '/' && !sellerWorkspace && <Link href="/" className="ml-3 hidden h-9 items-center gap-1.5 rounded px-2 text-sm font-semibold text-[#667085] hover:bg-slate-100 md:inline-flex"><Search size={16} />Katalog</Link>}
        {sellerWorkspace && <Link href="/" className="ml-3 hidden h-9 items-center gap-1.5 rounded px-2 text-sm font-semibold text-[#667085] hover:bg-slate-100 md:inline-flex"><Search size={16} />Xaridor bozori</Link>}
        {isAdmin && <Link href="/admin" className="ml-2 hidden h-9 items-center gap-1.5 rounded border border-[#E2E5EA] bg-[var(--accent-soft)] px-2.5 text-xs font-bold text-[var(--accent-hover)] hover:border-[var(--border-hover)] md:inline-flex"><ShieldCheck size={15} />Admin panel</Link>}
        {sellerAccess && !sellerWorkspace && !isAdmin && <Link href="/seller/listings" className="ml-3 hidden h-9 items-center gap-1.5 rounded bg-[var(--accent-soft)] px-2.5 text-xs font-bold text-[var(--accent-hover)] hover:bg-primary-soft md:inline-flex"><Store size={15} />Kabinetga qaytish</Link>}
        <nav aria-label="Katalog amallari" className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-2">
          <CurrencyToggle />
          <Button aria-label="So‘rov qoldirish" title="So‘rov qoldirish" onClick={openRequest} className="h-9 w-9 px-0 min-[380px]:w-auto min-[380px]:px-2 sm:px-3"><Plus size={16} strokeWidth={2.5} /><span className="hidden min-[380px]:inline">So‘rov<span className="hidden sm:inline"> qoldirish</span></span></Button>
          <Link href="/parts-list" aria-label={`Avto ro‘yxat, ${partListItems.length} detal`} title="Avto ro‘yxat" className="hidden h-9 items-center justify-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-2 text-sm font-semibold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] lg:inline-flex"><CarFront size={16} aria-hidden="true" /><span className="hidden xl:inline">Avto ro‘yxat</span>{partListItems.length > 0 && <span className="min-w-4 rounded-sm bg-white/20 px-1 text-center text-[10px] tabular-nums">{partListItems.length > 99 ? '99+' : partListItems.length}</span>}</Link>
          {!isTma && telegramHref && <a href={telegramHref} target="_blank" rel="noopener noreferrer" title="Telegram botini ochish" aria-label="Telegram botini ochish"
            className="hidden h-9 w-9 items-center justify-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] text-sm font-semibold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] sm:inline-flex xl:w-auto xl:px-2"><Send size={16} aria-hidden="true" /><span className="hidden xl:inline">Telegram</span></a>}
          <UserNav key={pathname} user={session?.user} role={role} loading={status === 'loading'} />
        </nav>
        </>}
      </div>
    </header>
    {adminWorkspace ? children : <main className="flex-1">{children}</main>}
    {!adminWorkspace && <Footer telegramHref={telegramHref} />}
    {!adminWorkspace && <nav aria-label="Asosiy navigatsiya" className={`bottom-navigation fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EA] bg-white ${isTma ? '' : 'md:hidden'} ${keyboardOpen ? 'hidden' : ''}`}>
      <div className="mx-auto flex h-14 max-w-xl items-stretch">
        {links.map(({ href, label, Icon, active }) => <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex flex-1 flex-col items-center justify-center gap-1 border-t-2 text-[10px] font-medium sm:text-[11px] ${active ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[#667085] hover:text-[#182230]'}`}><span className="relative inline-flex"><Icon size={20} aria-hidden="true" strokeWidth={1.7} />{href === '/parts-list' && partListItems.length > 0 && <span className="absolute -right-2 -top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[var(--accent)] px-0.5 text-[9px] font-bold leading-none text-white">{partListItems.length > 99 ? '99+' : partListItems.length}</span>}</span><span>{label}</span></Link>)}
      </div>
    </nav>}
    {!adminWorkspace && <AiChatWidget keyboardOpen={keyboardOpen} />}
  </>;
}
