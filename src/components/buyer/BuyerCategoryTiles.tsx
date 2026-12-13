import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PART_ZONES } from '@/lib/part-zones';

const categories = PART_ZONES.filter(zone => zone.id !== 'all');

export function BuyerCategoryTiles() {
  return <section aria-labelledby="buyer-categories-title" className="mt-8">
    <div className="mb-3 flex items-center justify-between">
      <h2 id="buyer-categories-title" className="text-lg font-semibold text-[#182230]">Kategoriyalar</h2>
      <Link href="/catalog" className="inline-flex items-center gap-1 text-sm font-medium text-[#0A1F44]">Barchasi<ArrowRight size={15} /></Link>
    </div>
    <nav aria-label="Ehtiyot qism kategoriyalari" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {categories.map(zone => <Link key={zone.id} href={`/catalog?zone=${zone.id}`} className="flex min-h-16 items-center gap-2 rounded border border-[#E2E5EA] bg-white px-3 py-2.5 text-sm font-medium text-[#182230] hover:bg-[#F0F2F5]">
        <CategoryIcon category={zone.id} className="size-5 shrink-0 text-[#0A1F44]" />
        <span className="line-clamp-2">{zone.label}</span>
      </Link>)}
    </nav>
  </section>;
}
