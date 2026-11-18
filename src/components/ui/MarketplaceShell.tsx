'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ClipboardList, Nut, Plus, Search, Send, Store, User } from 'lucide-react';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';
import { useCatalog } from '@/context/CatalogContext';
import { Footer } from '@/components/layout/Footer';
import { CurrencyToggle } from './CurrencyToggle';
import { UserNav } from './UserNav';
import { Button } from './Button';

export function MarketplaceShell({ children, telegramHref }: { children: React.ReactNode; telegramHref: string | null }) {
  const isTma = useIsTelegram();
  const { openRequest } = useCatalog();
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const sellerAccess = role === 'SELLER' || role === 'ADMIN';
  const links = [
    { href: '/', label: 'Qidiruv', Icon: Search, active: pathname === '/' || pathname.startsWith('/listings/') },
    { href: '/requests', label: 'So‘rovlarim', Icon: ClipboardList, active: pathname.startsWith('/requests') },
    { href: sellerAccess ? '/seller/listings' : '/seller/register', label: sellerAccess ? 'Kabinet' : 'Sotuvchi', Icon: Store, active: pathname.startsWith('/seller') },
    { href: '/profile', label: 'Profil', Icon: User, active: pathname === '/profile' || pathname === '/login' },
  ];

  return <>
    <header className={`catalog-header sticky top-0 z-40 border-b border-[#E2E8F0] bg-white text-[#0F172A] ${isTma ? 'pt-[env(safe-area-inset-top)]' : ''}`}>
      <div className="catalog-width flex h-[60px] items-center gap-1 sm:gap-3">
        <Link href="/" aria-label="AvtoPoisk bosh sahifa" className="inline-flex shrink-0 items-center gap-1 rounded font-display text-[19px] font-bold leading-none tracking-[-0.05em] sm:gap-1.5 sm:text-2xl">
          <Nut aria-hidden="true" strokeWidth={3} className="size-5 text-[#EA580C] sm:size-7" />
          <span>Avto<span className="text-[#EA580C]">Poisk</span></span>
        </Link>
        {pathname !== '/' && <Link href="/" className="ml-3 hidden h-9 items-center gap-1.5 rounded px-2 text-sm font-semibold text-[#475569] hover:bg-slate-100 md:inline-flex"><Search size={16} />Katalog</Link>}
        <nav aria-label="Katalog amallari" className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-2">
          <CurrencyToggle />
          <Button aria-label="So‘rov qoldirish" title="So‘rov qoldirish" onClick={openRequest} className="h-9 w-9 px-0 min-[380px]:w-auto min-[380px]:px-2 sm:px-3"><Plus size={16} strokeWidth={2.5} /><span className="hidden min-[380px]:inline">So‘rov<span className="hidden sm:inline"> qoldirish</span></span></Button>
          {telegramHref && <a href={telegramHref} target="_blank" rel="noopener noreferrer" title="Telegram botini ochish" aria-label="Telegram botini ochish"
            onClick={event => {
              const app = isTma && telegramWebApp();
              if (app && app.openTelegramLink) { event.preventDefault(); app.openTelegramLink(telegramHref); }
            }}
            className="inline-flex h-9 w-8 items-center justify-center gap-1.5 rounded text-sm font-semibold text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] sm:w-9 xl:w-auto xl:px-2"><Send size={17} aria-hidden="true" /><span className="hidden xl:inline">Telegram</span></a>}
          <UserNav key={pathname} user={session?.user} role={role} loading={status === 'loading'} />
        </nav>
      </div>
    </header>
    <main className="flex-1">{children}</main>
    <Footer telegramHref={telegramHref} />
    <nav aria-label="Asosiy navigatsiya" className={`bottom-navigation fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white ${isTma ? '' : 'md:hidden'}`}>
      <div className="mx-auto flex h-14 max-w-xl items-stretch">
        {links.map(({ href, label, Icon, active }) => <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex flex-1 flex-col items-center justify-center gap-1 border-t-2 text-[11px] font-medium ${active ? 'border-[#EA580C] text-[#C2410C]' : 'border-transparent text-[#475569] hover:text-[#0F172A]'}`}><Icon size={20} aria-hidden="true" strokeWidth={1.7} /><span>{label}</span></Link>)}
      </div>
    </nav>
  </>;
}
