'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { useCatalog } from '@/context/CatalogContext';
import { BuyerHero } from './BuyerHero';
import { Button } from '@/components/ui/Button';
import styles from './BuyerHome.module.css';
import { ListingCard, type ListingItem } from '@/components/listings/ListingCard';
import { BuyerCategoryTiles } from './BuyerCategoryTiles';

export default function BuyerHomePage() {
  const { region, selectedCar, openRequest } = useCatalog();
  const [items, setItems] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [nearby, setNearby] = useState(false);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '8', sort: nearby ? 'nearest' : 'newest' });
    if (region && !nearby) params.set('region', region);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    if (coordinates) {
      params.set('lat', String(coordinates.lat));
      params.set('lng', String(coordinates.lng));
    }
    setLoading(true);
    setError('');
    fetch(`/api/search?${params}`, { signal: controller.signal })
      .then(async response => {
        const result = await response.json() as { hits?: ListingItem[] };
        if (!response.ok) throw new Error('E’lonlarni yuklab bo‘lmadi.');
        if (!controller.signal.aborted) setItems(Array.isArray(result.hits) ? result.hits : []);
      })
      .catch(() => { if (!controller.signal.aborted) setError('E’lonlarni yuklab bo‘lmadi.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedCar?.modelId, selectedCar?.year, coordinates, nearby, retry, region]);

  function showNearby() {
    if (!navigator.geolocation) {
      toast.error('Qurilmangiz joylashuvni aniqlay olmaydi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(position => {
      setCoordinates({ lat: position.coords.latitude, lng: position.coords.longitude });
      setNearby(true);
    }, () => toast.error('Joylashuvga ruxsat berilmadi.'), { timeout: 10000, enableHighAccuracy: true });
  }

  return <>
    <BuyerHero />
    <div className={`marketplace-width ${styles.catalog}`}>
    <section aria-labelledby="home-listings-title" className="pb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="home-listings-title" className="text-xl font-semibold text-foreground sm:text-3xl">Ehtiyot qismlar</h2>
          {selectedCar?.modelId && <p className="mt-0.5 text-sm text-[#667085]">{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year ? ` · ${selectedCar.year}` : ''}</p>}</div>
        <div className="flex items-center gap-3"><Link href="/catalog" aria-label="Filtrlar" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm"><SlidersHorizontal size={16} aria-hidden="true" /><span className="hidden sm:inline">Filtrlar</span></Link><button type="button" aria-label={nearby ? 'Eng yangilari' : 'Yaqin atrofda'} onClick={nearby ? () => { setNearby(false); setCoordinates(null); } : showNearby} className="inline-flex min-h-11 items-center gap-1.5 rounded border border-[#E2E5EA] bg-white px-3 text-xs font-semibold text-[#182230] hover:bg-[#F0F2F5]">
          <MapPin size={15} /><span className="hidden sm:inline">{nearby ? 'Eng yangilari' : 'Yaqin atrofda'}</span>
        </button></div>
      </div>
      <BuyerCategoryTiles />
      {loading ? <div role="status" className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">{Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse rounded border border-[#E2E5EA] bg-white" />)}</div>
        : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#E2E5EA] bg-white p-4 text-sm text-[#667085]"><span>{error}</span><button type="button" onClick={() => setRetry(value => value + 1)} className="font-semibold text-[#0A1F44]">Qayta yuklash</button></div>
        : items.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">{items.map((item, index) => <ListingCard key={item.id} listing={item} eager={index < 2} />)}</div>
        : <div className="rounded border border-[#E2E5EA] bg-white px-4 py-8 text-center text-sm text-[#667085]">Hozircha mos e’lon yo‘q.</div>}
      <Link href="/catalog" className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded border border-[#E2E5EA] bg-white text-sm font-semibold text-[#0A1F44] hover:bg-[#F0F2F5]">Barcha e’lonlar<ArrowRight size={16} /></Link>
    </section>
    <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[var(--surface-muted)] p-6">
      <h2 className="text-lg font-semibold">Kerakli detalni topa olmadingizmi?</h2><Button onClick={openRequest}>So‘rov qoldirish</Button>
    </section>
  </div></>;
}
