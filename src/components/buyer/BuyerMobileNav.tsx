'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, LayoutGrid, ShoppingCart, UserRound } from 'lucide-react';
import { usePartList } from '@/context/PartListContext';

const ENTRIES = [
  { href: '/catalog', label: 'Katalog', Icon: LayoutGrid },
  { href: '/requests', label: 'So‘rovlar', Icon: ClipboardList },
  { href: '/parts-list', label: 'Savatcha', Icon: ShoppingCart },
  { href: '/profile', label: 'Profil', Icon: UserRound },
] as const;

function isNavEntryActive(href: string, pathname: string) {
  if (href === '/catalog') return pathname === '/' || pathname === '/catalog';
  if (href === '/profile') return ['/profile', '/login', '/register'].includes(pathname);
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Fixed bottom navigation bar for buyer pages on mobile viewports. */
export function BuyerMobileNav({ visible = true }: { visible?: boolean }) {
  const pathname = usePathname();
  const { items } = usePartList();
  if (!visible) return null;

  return (
    <nav
      aria-label="Asosiy navigatsiya"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EA] bg-white pb-[var(--app-safe-bottom)] md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-xl items-stretch">
        {ENTRIES.map(({ href, label, Icon }) => {
          const active = isNavEntryActive(href, pathname);
          const showBadge = href === '/parts-list' && items.length > 0;

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${
                active ? 'text-[#0A1F44]' : 'text-[#667085]'
              }`}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                {showBadge && (
                  <span className="absolute -right-2 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#164E63] px-1 text-[9px] font-bold tabular-nums text-white">
                    {items.length > 99 ? '99+' : items.length}
                  </span>
                )}
              </span>
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
