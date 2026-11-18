'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useCatalog } from '@/context/CatalogContext';
import { GarageSearchBar } from '@/components/search/GarageSearchBar';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { ListingCard, type ListingItem } from '@/components/listings/ListingCard';
import { PartRequestForm } from '@/components/requests/PartRequestForm';
import { CATALOG_CATEGORIES, LISTING_CONDITIONS, REGIONS, type CatalogCategory } from '@/lib/catalog';

export default function BuyerHomePage() {
  const { query, selectedCar } = useCatalog();
  const { currency } = useCurrency();
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<CatalogCategory>('all');
  const [condition, setCondition] = useState('');
  const [region, setRegion] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [delivery, setDelivery] = useState(false);
  const [sort, setSort] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState({ key: '', page: 0 });
  useEffect(() => { const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  const searchKey = useMemo(() => {
    const params = new URLSearchParams({ currency, sort, limit: '24' });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    if (category !== 'all') params.set('zone', category);
    if (condition) params.set('condition', condition);
    if (region) params.set('region', region);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (delivery) params.set('delivery', 'true');
    return params.toString();
  }, [debouncedQuery, selectedCar?.modelId, selectedCar?.year, currency, sort, category, condition, region, minPrice, maxPrice, delivery]);
  const page = pagination.key === searchKey ? pagination.page : 0;
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(`/api/search?${searchKey}&offset=${page * 24}`, { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'E’lonlarni yuklab bo‘lmadi.');
      if (controller.signal.aborted) return;
      setListings(previous => page === 0 ? data.hits : [...previous, ...data.hits.filter((item: ListingItem) => !previous.some(old => old.id === item.id))]);
      setTotal(data.total);
    }).catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Qidiruv ishlamadi.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [searchKey, page, retry]);
  const activeFilters = [condition, region, minPrice, maxPrice, delivery ? 'delivery' : ''].filter(Boolean).length;
  const clearFilters = () => { setCondition(''); setRegion(''); setMinPrice(''); setMaxPrice(''); setDelivery(false); };
  return <>
    <GarageSearchBar />
    <nav aria-label="Detal toifalari" className="border-b border-border bg-surface">
      <div className="catalog-width category-scroll overflow-x-auto">
        <div className="grid h-[76px] min-w-max grid-flow-col auto-cols-[128px] gap-1 lg:min-w-0 lg:grid-flow-row lg:grid-cols-7">
          {CATALOG_CATEGORIES.map(item => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                aria-controls="catalog-results"
                onClick={() => setCategory(item.id)}
                className={`relative my-1.5 flex min-w-0 items-center justify-center gap-2 rounded px-2 text-left text-xs font-semibold leading-4 transition-colors focus-visible:-outline-offset-2 ${active ? 'bg-orange-50 text-[#C2410C]' : 'text-muted hover:bg-slate-50 hover:text-foreground'}`}
              >
                <CategoryIcon category={item.id} className="h-8 w-8 shrink-0 xl:h-10 xl:w-10" />
                <span>{item.label}</span>
                {active && <span aria-hidden="true" className="absolute inset-x-2 -bottom-1.5 h-0.5 bg-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
    <div className="catalog-width py-5">
      <div className="grid items-start gap-5 lg:grid-cols-[212px_minmax(0,1fr)]">
        <aside aria-label="E’lon filtrlari" className={`rounded border border-border bg-white p-3.5 ${showFilters ? '' : 'hidden lg:block'}`}>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Filtrlar</h2>{activeFilters > 0 && <button type="button" onClick={clearFilters} className="text-xs text-muted underline">Tozalash</button>}</div>
          <fieldset className="border-b border-border pb-4"><legend className="mb-2 text-xs font-semibold text-muted">Holati va turi</legend>
            {[['', 'Barchasi'], ...Object.entries(LISTING_CONDITIONS).map(([value, info]) => [value, info.label])].map(([value, label]) => <label key={value} className="flex cursor-pointer items-center gap-2 py-1.5 text-xs text-muted"><input type="radio" name="condition" checked={condition === value} onChange={() => setCondition(value)} className="accent-primary" />{label}</label>)}
          </fieldset>
          <label className="mt-4 block text-xs font-semibold text-muted">Hudud<select value={region} onChange={e => setRegion(e.target.value)} className="catalog-input mt-2 !px-2 !text-xs"><option value="">Barcha hududlar</option>{REGIONS.map(value => <option key={value}>{value}</option>)}</select></label>
          <fieldset className="mt-4"><legend className="text-xs font-semibold text-muted">Narx <span className="font-mono">({currency})</span></legend><div className="mt-2 grid grid-cols-2 gap-2"><input aria-label="Minimal narx" type="number" min="0" step="any" value={minPrice} onChange={e => setMinPrice(e.target.value)} placeholder="Dan" className="catalog-input !px-2 font-mono !text-xs tabular-nums" /><input aria-label="Maksimal narx" type="number" min="0" step="any" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="Gacha" className="catalog-input !px-2 font-mono !text-xs tabular-nums" /></div></fieldset>
          <label className="mt-4 flex cursor-pointer items-start gap-2 border-t border-border pt-4 text-xs text-muted"><input type="checkbox" checked={delivery} onChange={e => setDelivery(e.target.checked)} className="mt-0.5 accent-primary" />Viloyatlarga yetkazib berish bor</label>
          <button type="button" onClick={() => setShowFilters(false)} className="mt-4 w-full rounded bg-primary py-2 text-sm font-bold text-white hover:bg-[#C2410C] lg:hidden">Natijalarni ko‘rish</button>
        </aside>
        <section id="catalog-results" tabIndex={-1} aria-label="E’lonlar" className="min-w-0 scroll-mt-20">
          <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-2"><h1 className="truncate font-display text-xl font-bold tracking-tight">{debouncedQuery ? `“${debouncedQuery}”` : category === 'all' ? 'Ehtiyot qismlar' : CATALOG_CATEGORIES.find(item => item.id === category)?.label}</h1><span aria-live="polite" className="shrink-0 font-mono text-xs tabular-nums text-muted">{loading ? '…' : error ? '' : `${total.toLocaleString('uz-UZ')} e’lon`}</span></div>
            <div className="flex items-center gap-2"><button type="button" onClick={() => setShowFilters(value => !value)} aria-expanded={showFilters} className="flex h-8 items-center gap-1.5 rounded border border-border bg-white px-2 text-xs lg:hidden"><SlidersHorizontal size={14} />Filtrlar{activeFilters ? ` (${activeFilters})` : ''}</button>
              <select aria-label="Saralash" value={sort} onChange={e => setSort(e.target.value)} className="h-8 max-w-40 rounded border border-border bg-white px-2 text-xs text-muted"><option value="newest">Eng yangi</option><option value="price_asc">Avval arzonlari</option><option value="price_desc">Avval qimmatlari</option></select>
            </div>
          </div>
          {error ? <div role="alert" className="rounded border border-red-200 bg-white p-5"><AlertCircle size={20} className="mb-2 text-red-700" /><p className="text-sm text-muted">{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 text-sm font-semibold underline">Qayta urinish</button></div>
            : loading && page === 0 ? <div role="status" aria-label="E’lonlar yuklanmoqda" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-[250px] animate-pulse rounded border border-border bg-white p-3"><div className="mb-3 flex gap-2"><div className="h-[76px] w-[76px] rounded bg-gray-100" /><div className="flex-1 space-y-2"><div className="h-3 bg-gray-100" /><div className="h-8 bg-gray-100" /></div></div><div className="h-5 w-2/3 bg-gray-100" /><div className="mt-3 h-12 bg-gray-50" /><div className="mt-4 h-9 bg-gray-100" /></div>)}</div>
            : listings.length ? <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} eager={index < 4} />)}</div>
            : <div className="mb-4 rounded border border-border bg-white p-4"><h2 className="text-base font-semibold">Hozircha mos e’lon topilmadi</h2><p className="mt-1 text-sm text-muted">Filtrlarni o‘zgartiring yoki pastdagi forma orqali sotuvchilardan so‘rang.</p>{activeFilters > 0 && <button type="button" onClick={clearFilters} className="mt-2 text-xs underline">Filtrlarni tozalash</button>}</div>}
          {!error && listings.length > 0 && listings.length < total && page < 41 && <button type="button" disabled={loading} onClick={() => setPagination({ key: searchKey, page: page + 1 })} className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded border border-border bg-white text-sm font-semibold hover:bg-gray-50 disabled:opacity-50">{loading ? 'Yuklanmoqda…' : 'Yana e’lonlarni ko‘rish'}<ChevronDown size={16} /></button>}
          {!loading && <section className="mt-5 rounded border border-slate-800 bg-[#0f172a] p-4 text-white sm:p-5" aria-labelledby="part-request-banner-title">
            <h2 id="part-request-banner-title" className="text-lg font-semibold">Kerakli detal topilmadimi?</h2><p className="mb-4 mt-1 text-sm text-slate-300">Bir daqiqada so‘rov qoldiring — mos sotuvchilarga bir vaqtda yuboramiz.</p>
            <PartRequestForm key={`${selectedCar?.modelId || ''}:${selectedCar?.year || ''}:${debouncedQuery}`} compact initialQuery={debouncedQuery} initialCar={selectedCar} />
          </section>}
        </section>
      </div>
    </div>
  </>;
}
