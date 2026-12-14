'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart, MapPin, MessageSquare } from 'lucide-react';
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
  const { openRequest } = useCatalog();
  const role = (session?.user as { role?: string } | undefined)?.role;
  return <header className={`sticky top-0 z-40 border-b border-[#E2E5EA] bg-white ${isTma ? 'pt-[var(--app-safe-top)]' : ''}`}>
    <div className="marketplace-width flex h-16 items-center gap-3 md:h-20">
      <Link href="/" aria-label="AvtoPoisk bosh sahifa" className="inline-flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#0A1F44]">
        <SuspensionIcon size={26} strokeWidth={2.1} aria-hidden="true" />AvtoPoisk
      </Link>
      <Link href="/catalog" className={`hidden h-10 shrink-0 items-center gap-2 rounded px-3 text-sm font-semibold md:inline-flex ${pathname === '/catalog' ? 'bg-[#EAF6FF] text-[#0A1F44]' : 'text-[#182230] hover:bg-[#F0F2F5]'}`}>
        Katalog
      </Link>
      <LocationSelector />
      <div className="hidden min-w-0 flex-1 md:block">{pathname !== '/' && <CatalogSearch className="max-w-3xl" />}</div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0">
        <Button variant="ghost" onClick={openRequest} className="hidden lg:inline-flex"><MessageSquare size={18} aria-hidden="true" />So‘rov qoldirish</Button>
        {status === 'unauthenticated' && <div className="hidden items-center gap-1.5 sm:flex"><span className="text-xs text-[#52647A]">Narx:</span><CurrencyToggle variant="buyer" title="Narxlarni so‘m yoki AQSH dollarida ko‘rsatish" /></div>}
        <Link href="/parts-list" aria-label={`Saralanganlar${items.length ? `, ${items.length} ta` : ''}`} title="Saralanganlar" className="relative grid size-11 place-items-center rounded text-[#182230] hover:bg-[#F0F2F5]">
          <Heart size={19} aria-hidden="true" />
          {items.length > 0 && <span className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#0A1F44] px-1 text-[9px] font-bold text-white">{items.length > 99 ? '99+' : items.length}</span>}
        </Link>
        <UserNav key={pathname} user={session?.user} role={role} buyerWorkspace loading={status === 'loading'} />
      </div>
    </div>
    {pathname !== '/' && <div className="marketplace-width pb-3 md:hidden"><CatalogSearch /></div>}
  </header>;
}
