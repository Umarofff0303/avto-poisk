'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { MapPin, Menu, MessageSquare } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useIsTelegram } from '@/context/TelegramContext';
import { useCatalog } from '@/context/CatalogContext';
import { Button } from '@/components/ui/Button';
import { usePartList } from '@/context/PartListContext';
import { REGIONS } from '@/lib/catalog';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';
import { UserNav } from '@/components/ui/UserNav';
import { CatalogSearch } from '@/components/search/CatalogSearch';
import { useCompare } from '@/context/CompareContext';
import { PartListIcon } from '@/components/listings/PartListIcon';

function LocationSelector() {
  const pathname = usePathname();
  const router = useRouter();
  const [region, setRegion] = useState('');

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('region');
    if (fromUrl && REGIONS.includes(fromUrl)) setRegion(fromUrl);
    else {
      try {
        const saved = localStorage.getItem('avtopoisk_buyer_region') || '';
        if (REGIONS.includes(saved)) setRegion(saved);
      } catch { /* A region can still be selected for this session. */ }
    }
    const syncRegion = (event: Event) => setRegion((event as CustomEvent<string>).detail || '');
    window.addEventListener('avtopoisk-region-change', syncRegion);
    return () => window.removeEventListener('avtopoisk-region-change', syncRegion);
  }, []);

  function changeRegion(value: string) {
    setRegion(value);
    window.dispatchEvent(new CustomEvent('avtopoisk-region-change', { detail: value }));
    try { value ? localStorage.setItem('avtopoisk_buyer_region', value) : localStorage.removeItem('avtopoisk_buyer_region'); }
    catch { /* Keep the selection in the current page if storage is unavailable. */ }
    if (pathname === '/' || pathname === '/catalog') {
      const params = new URLSearchParams(window.location.search);
      if (value) params.set('region', value);
      else params.delete('region');
      router.push(`/catalog${params.size ? `?${params}` : ''}`);
    }
  }

  return <label className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded border border-[#E2E5EA] px-1.5 text-[#667085] lg:h-10 lg:gap-1.5 lg:px-2.5">
    <MapPin size={15} aria-hidden="true" className="text-[#0A1F44]" />
    <span className="sr-only">Hudud</span>
    <select value={region} onChange={event => changeRegion(event.target.value)} aria-label="Hududni tanlang" className="min-h-11 max-w-16 bg-transparent text-[10px] font-medium text-[#182230] outline-none lg:max-w-32 lg:text-xs">
      <option value="">Hudud</option>
      {REGIONS.map(item => <option key={item} value={item}>{item}</option>)}
    </select>
  </label>;
}

export function BuyerHeader({ isTma }: { isTma: boolean }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { items } = usePartList();
  const compare = useCompare();
  const { openRequest } = useCatalog();
  const role = (session?.user as { role?: string } | undefined)?.role;
  return <header className={`buyer-header sticky top-0 z-40 border-b border-[#E4E7EC] bg-white ${isTma ? 'pt-[var(--app-safe-top)]' : ''}`}>
    <div className="marketplace-width flex h-[52px] items-center gap-2 md:h-[76px] md:gap-4">
      <Link href="/catalog" aria-label="AvtoPoisk katalogi" className="inline-flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#102A3A] md:text-xl">
        <SuspensionIcon size={24} strokeWidth={2.1} aria-hidden="true" />AvtoPoisk
      </Link>
      <LocationSelector />
      <div className="hidden min-w-0 flex-1 md:block">{pathname !== '/' && <CatalogSearch className="mx-auto max-w-4xl" />}</div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0">
        <Button variant="ghost" onClick={openRequest} className="hidden lg:inline-flex"><MessageSquare size={18} aria-hidden="true" />So‘rov qoldirish</Button>
        <div className="hidden items-center gap-1.5 md:flex"><span className="hidden text-xs text-[#52647A] lg:inline">Narx valyutasi:</span><CurrencyToggle variant="buyer" title="Katalogdagi narxlarni so‘m yoki AQSH dollarida ko‘rsatish" /></div>
        <Link href="/parts-list" aria-label={`Saqlanganlar${items.length ? `, ${items.length} ta` : ''}`} title="Saqlanganlar" className="relative hidden size-11 place-items-center rounded text-[#17212B] hover:bg-[#F7F8FA] md:grid">
          <PartListIcon kind="list" size={24} />
          {items.length > 0 && <span className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#164E63] px-1 text-[9px] font-bold text-white">{items.length > 99 ? '99+' : items.length}</span>}
        </Link>
        <Link href="/compare" aria-label={`Solishtirish${compare.items.length ? `, ${compare.items.length} ta` : ''}`} title="Solishtirish" className="relative hidden size-11 place-items-center rounded text-[#17212B] hover:bg-[#F7F8FA] md:grid">
          <span aria-hidden="true" className="grid size-5 grid-cols-2 gap-0.5">{Array.from({ length: 4 }, (_, index) => <span key={index} className="rounded-[2px] border border-current" />)}</span>
          {compare.items.length > 0 && <span className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#164E63] px-1 text-[9px] font-bold text-white">{compare.items.length}</span>}
        </Link>
        <div className="hidden md:block"><UserNav key={pathname} user={session?.user} role={role} buyerWorkspace loading={status === 'loading'} /></div>
        <details className="relative md:hidden">
          <summary aria-label="Menyu" className="grid size-11 list-none cursor-pointer place-items-center rounded text-[#17212B] hover:bg-[#F7F8FA] [&::-webkit-details-marker]:hidden"><Menu className="size-5" aria-hidden="true" /></summary>
          <nav aria-label="Profil va qo‘shimcha menyu" className="absolute right-0 top-full z-50 mt-2 w-60 rounded-md border border-[#E4E7EC] bg-white p-2">
            <Link href="/catalog" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">Katalog</Link>
            <Link href="/parts-list" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]"><PartListIcon kind="list" size={20} />Saqlanganlar ({items.length})</Link>
            <Link href="/compare" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">Solishtirish ({compare.items.length})</Link>
            <Link href="/garage" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">Mening avtomobillarim</Link>
            <Link href="/profile" className="flex min-h-11 items-center gap-3 rounded px-3 text-sm hover:bg-[#F7F8FA]">Profil</Link>
            <div className="border-t border-[#E4E7EC] px-3 py-3"><p className="text-xs font-semibold text-[#17212B]">Narxlarni ko‘rsatish</p><p className="mb-2 mt-1 text-[11px] leading-4 text-[#586573]">Narxlarni so‘m yoki AQSH dollarida ko‘rsatadi.</p><CurrencyToggle variant="buyer" title="Katalogdagi narxlarni so‘m yoki AQSH dollarida ko‘rsatish" /></div>
          </nav>
        </details>
      </div>
    </div>
    {pathname !== '/' && <div className="marketplace-width catalog-mobile-search-row md:hidden"><CatalogSearch className="catalog-mobile-search" /></div>}
  </header>;
}
