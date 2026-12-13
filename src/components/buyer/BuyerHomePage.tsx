'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, Search, Send } from 'lucide-react';
import { toast } from 'sonner';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { ListingCard, type ListingItem } from '@/components/listings/ListingCard';
import { BuyerCategoryTiles } from './BuyerCategoryTiles';

export default function BuyerHomePage() {
  const { selectedCar, selectCar, openRequest } = useCatalog();
  const [items, setItems] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [nearby, setNearby] = useState(false);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '8', sort: nearby ? 'nearest' : 'newest' });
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
  }, [selectedCar?.modelId, selectedCar?.year, coordinates, nearby, retry]);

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

  return <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
    <section aria-labelledby="home-title" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,.85fr)] lg:items-start">
      <div className="py-1">
        <p className="text-sm font-medium text-[#667085]">O‘zbekistondagi ehtiyot qismlar bozori</p>
        <h1 id="home-title" className="mt-1 text-2xl font-semibold tracking-tight text-[#182230] sm:text-[28px]">Kerakli detalni toping</h1>
        <p className="mt-2 text-sm text-[#667085]">OEM, nomi yoki avtomobilingiz bo‘yicha qidiring.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/catalog" className="inline-flex h-10 items-center gap-2 rounded bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#0D3E7C]"><Search size={16} />Katalogni ochish</Link>
          <button type="button" onClick={openRequest} className="inline-flex h-10 items-center gap-2 rounded border border-[#E2E5EA] bg-white px-4 text-sm font-semibold text-[#182230] hover:bg-[#F0F2F5]"><Send size={15} />Detal so‘rash</button>
        </div>
      </div>
      <section aria-labelledby="home-vehicle-title" className="rounded border border-[#E2E5EA] bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 id="home-vehicle-title" className="text-sm font-semibold text-[#182230]">Avtomobilni tanlang</h2><p className="mt-0.5 text-xs text-[#667085]">Mos ehtiyot qismlarni ko‘rish uchun</p></div>
          {selectedCar?.modelId && <button type="button" onClick={() => selectCar(null)} className="text-xs font-medium text-[#667085] underline">Tozalash</button>}
        </div>
        <CarSelector initialCar={selectedCar} onSelectCar={selectCar} />
      </section>
    </section>

    <BuyerCategoryTiles />

    <section aria-labelledby="home-listings-title" className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="home-listings-title" className="text-lg font-semibold text-[#182230]">{nearby ? 'Yaqin atrofdagi e’lonlar' : selectedCar?.modelId ? 'Avtomobilingizga mos e’lonlar' : 'Yangi e’lonlar'}</h2>
          {selectedCar?.modelId && <p className="mt-0.5 text-sm text-[#667085]">{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year ? ` · ${selectedCar.year}` : ''}</p>}</div>
        <button type="button" onClick={nearby ? () => { setNearby(false); setCoordinates(null); } : showNearby} className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E2E5EA] bg-white px-3 text-xs font-semibold text-[#182230] hover:bg-[#F0F2F5]">
          <MapPin size={15} />{nearby ? 'Eng yangilari' : 'Yaqin atrofda'}
        </button>
      </div>
      {loading ? <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse rounded border border-[#E2E5EA] bg-white" />)}</div>
        : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#E2E5EA] bg-white p-4 text-sm text-[#667085]"><span>{error}</span><button type="button" onClick={() => setRetry(value => value + 1)} className="font-semibold text-[#0A1F44]">Qayta yuklash</button></div>
        : items.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} listing={item} eager={index < 2} />)}</div>
        : <div className="rounded border border-[#E2E5EA] bg-white px-4 py-8 text-center text-sm text-[#667085]">Hozircha mos e’lon yo‘q.</div>}
      <Link href="/catalog" className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded border border-[#E2E5EA] bg-white text-sm font-semibold text-[#0A1F44] hover:bg-[#F0F2F5]">Barcha e’lonlar<ArrowRight size={16} /></Link>
    </section>
  </div>;
}
