'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bookmark, LayoutGrid, UserRound } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';

const entries = [
  { href: '/catalog', label: 'Katalog', Icon: LayoutGrid },
  { href: '/parts-list', label: 'Saqlanganlar', Icon: Bookmark },
  { href: '/compare', label: 'Solishtirish', Icon: null },
  { href: '/profile', label: 'Profil', Icon: UserRound },
];

export function BuyerMobileNav({ visible = true }: { visible?: boolean }) {
  const pathname = usePathname();
  const { items } = useCompare();
  if (!visible) return null;

  return <nav aria-label="Asosiy navigatsiya" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EA] bg-white pb-[var(--app-safe-bottom)] md:hidden">
    <div className="mx-auto flex h-16 max-w-xl items-stretch">
      {entries.map(({ href, label, Icon }) => {
        const active = href === '/catalog' ? pathname === '/' || pathname === '/catalog' : href === '/profile'
          ? ['/profile', '/login', '/register'].includes(pathname)
          : pathname === href || pathname.startsWith(`${href}/`);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${active ? 'text-[#0A1F44]' : 'text-[#667085]'}`}>
          <span className="relative">{Icon ? <Icon size={20} strokeWidth={1.8} aria-hidden="true" /> : <span aria-hidden="true" className="grid size-5 grid-cols-2 gap-0.5">{Array.from({ length: 4 }, (_, index) => <span key={index} className="rounded-[2px] border border-current" />)}</span>}{href === '/compare' && items.length > 0 && <span className="absolute -right-2 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#164E63] px-1 text-[9px] font-bold text-white">{items.length}</span>}</span>
          <span className="truncate">{label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
