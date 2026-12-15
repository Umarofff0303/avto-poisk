'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, MessageSquare } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useCatalog } from '@/context/CatalogContext';
import { Button } from '@/components/ui/Button';
import { usePartList } from '@/context/PartListContext';
import { RegionPicker } from '@/components/ui/RegionPicker';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';
import { UserNav } from '@/components/ui/UserNav';
import { CatalogSearch } from '@/components/search/CatalogSearch';
import { PartListIcon } from '@/components/listings/PartListIcon';

function LocationSelector() {
  const pathname = usePathname();
  const router = useRouter();
  const { region, setRegion } = useCatalog();

  const handleRegionChange = (value: string) => {
    setRegion(value);
    if (pathname !== '/') return;
    const params = new URLSearchParams(window.location.search);
    if (value) params.set('region', value);
    else params.delete('region');
    router.push(`/catalog${params.size ? `?${params}` : ''}`);
  };

  return <RegionPicker compact value={region || ''} onChange={handleRegionChange} />;
}

/** Sticky buyer marketplace header with region selector, search, currency toggle, and cart link. */
export function BuyerHeader({ isTma }: { isTma: boolean }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { items } = usePartList();
  const { openRequest } = useCatalog();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const cartLabel = `Savatcha${items.length ? `, ${items.length} ta detal` : ''}`;
  const cartBadge = items.length > 99 ? '99+' : items.length;

  return (
    <header className={`buyer-header sticky top-0 z-40 border-b border-[#E4E7EC] bg-white ${isTma ? 'pt-[var(--app-safe-top)]' : ''}`}>
      <div className="marketplace-width flex h-[52px] items-center gap-2 md:h-[76px] md:gap-4">
        <Link
          href="/catalog"
          aria-label="AvtoPoisk katalogi"
          className="inline-flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#102A3A] md:text-xl"
        >
          <SuspensionIcon size={24} strokeWidth={2.1} aria-hidden="true" />
          <span>AvtoPoisk</span>
        </Link>
        <LocationSelector />
        <div className="hidden min-w-0 flex-1 lg:block">
          {pathname !== '/' && <CatalogSearch className="mx-auto max-w-4xl" />}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0">
          <Button
            variant="ghost"
            onClick={openRequest}
            aria-label="So‘rov qoldirish"
            title="So‘rov qoldirish"
            className="hidden px-3 md:inline-flex"
          >
            <MessageSquare size={18} aria-hidden="true" />
            <span className="hidden xl:inline">So‘rov qoldirish</span>
          </Button>
          <div className="hidden items-center gap-1.5 md:flex">
            <span className="hidden text-xs text-[#52647A] xl:inline">Narx valyutasi:</span>
            <CurrencyToggle variant="buyer" title="Katalogdagi narxlarni so‘m yoki AQSH dollarida ko‘rsatish" />
          </div>
          <Link
            href="/parts-list"
            aria-label={cartLabel}
            title="Savatcha"
            className="relative hidden size-11 place-items-center rounded text-[#17212B] transition-colors hover:bg-[#F7F8FA] md:grid"
          >
            <PartListIcon kind="list" size={22} />
            {items.length > 0 && (
              <span className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#164E63] px-1 text-[9px] font-bold tabular-nums text-white">
                {cartBadge}
              </span>
            )}
            <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
              {items.length ? `Savatchada ${items.length} ta detal` : 'Savatcha bo‘sh'}
            </span>
          </Link>
          <div className="hidden md:block">
            <UserNav key={pathname} user={session?.user} role={role} buyerWorkspace loading={status === 'loading'} />
          </div>
          <details className="relative shrink-0 md:hidden">
            <summary
              aria-label="Menyu"
              className="grid size-11 list-none cursor-pointer place-items-center rounded text-[#17212B] hover:bg-[#F7F8FA] [&::-webkit-details-marker]:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </summary>
            <nav
              aria-label="Profil va qo‘shimcha menyu"
              className="absolute right-0 top-full z-50 mt-2 w-60 rounded-md border border-[#E4E7EC] bg-white p-2"
            >
              <Link href="/catalog" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">
                Katalog
              </Link>
              <Link href="/parts-list" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">
                <PartListIcon kind="list" size={20} />
                <span>Savatcha ({items.length})</span>
              </Link>
              <Link href="/garage" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">
                Mening avtomobillarim
              </Link>
              <Link href="/profile" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">
                Profil
              </Link>
              <div className="border-t border-[#E4E7EC] px-3 py-3">
                <p className="text-xs font-semibold text-[#17212B]">Narxlarni ko‘rsatish</p>
                <p className="mb-2 mt-1 text-[11px] leading-4 text-[#586573]">Narxlarni so‘m yoki AQSH dollarida ko‘rsatadi.</p>
                <CurrencyToggle variant="buyer" title="Katalogdagi narxlarni so‘m yoki AQSH dollarida ko‘rsatish" />
              </div>
            </nav>
          </details>
        </div>
      </div>
      {pathname !== '/' && (
        <div className="marketplace-width catalog-mobile-search-row lg:hidden">
          <CatalogSearch className="catalog-mobile-search" />
        </div>
      )}
    </header>
  );
}
