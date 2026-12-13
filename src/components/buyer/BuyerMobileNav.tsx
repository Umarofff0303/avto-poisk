'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CarFront, Heart, House, Menu, UserRound } from 'lucide-react';
import { usePartList } from '@/context/PartListContext';

const entries = [
  { href: '/', label: 'Asosiy', Icon: House },
  { href: '/catalog', label: 'Katalog', Icon: Menu },
  { href: '/garage', label: 'Avtomobil', Icon: CarFront },
  { href: '/parts-list', label: 'Saralangan', Icon: Heart },
  { href: '/profile', label: 'Profil', Icon: UserRound },
];

export function BuyerMobileNav({ visible = true }: { visible?: boolean }) {
  const pathname = usePathname();
  const { items } = usePartList();
  if (!visible) return null;

  return <nav aria-label="Asosiy navigatsiya" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EA] bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
    <div className="mx-auto flex h-16 max-w-xl items-stretch">
      {entries.map(({ href, label, Icon }) => {
        const active = href === '/' ? pathname === '/' : href === '/profile'
          ? ['/profile', '/login', '/register'].includes(pathname)
          : pathname === href || pathname.startsWith(`${href}/`);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium ${active ? 'text-[#0A1F44]' : 'text-[#667085]'}`}>
          <span className="relative"><Icon size={20} strokeWidth={1.8} aria-hidden="true" />{href === '/parts-list' && items.length > 0 && <span className="absolute -right-2 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#0A1F44] px-1 text-[9px] font-bold text-white">{items.length > 99 ? '99+' : items.length}</span>}</span>
          <span className="truncate">{label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
