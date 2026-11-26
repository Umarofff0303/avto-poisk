import type { CatalogCategory } from '@/lib/catalog';
import { PART_ZONES } from '@/lib/part-zones';
import { getPartShapeKind } from '@/components/listings/PartShapeIcon';
import { CategoryIcon } from '@/components/search/CategoryIcon';

function resolvePlaceholderCategory(category?: string | null, title?: string): CatalogCategory {
  const label = `${category || ''} ${title || ''}`.toLocaleLowerCase();
  if (/moy|filtr|filter|antifriz|tosol|suyuqlik/.test(label)) return 'oil_filters';

  const shape = getPartShapeKind(category, title);
  switch (shape) {
    case 'engine':
      return 'engine';
    case 'suspension':
      return 'chassis';
    case 'brake':
      return 'brakes';
    case 'body':
      return 'body';
    case 'light':
      return 'electrics';
    case 'wheel':
      return 'wheels';
    default:
      return 'all';
  }
}

function getZoneLabel(zoneId: CatalogCategory): string {
  if (zoneId === 'all') return 'Ehtiyot qism · rasm yo‘q';
  return PART_ZONES.find((z) => z.id === zoneId)?.label || 'Ehtiyot qism';
}

interface PartImagePlaceholderProps {
  category?: string | null;
  title?: string;
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Technical vector placeholder grouped by part category (engine, body, chassis, brakes, etc.)
 * so listings without uploaded photos stay visually distinct instead of showing a blank box.
 */
export function PartImagePlaceholder({
  category,
  title,
  size = 'sm',
  className = '',
}: PartImagePlaceholderProps) {
  const zone = resolvePlaceholderCategory(category, title);

  if (size === 'lg') {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-[#F5F5F7] p-6 text-center ${className}`}
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-md border border-[#E5E5EA] bg-white text-[var(--accent)] shadow-sm">
          <CategoryIcon category={zone} className="h-12 w-12" />
        </div>
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[#1D1D1F]">{getZoneLabel(zone)}</p>
          <p className="text-[11px] text-[#86868B]">Sotuvchi hali rasm yuklamagan</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-[#F5F5F7] text-[var(--accent)]/80 ${className}`}
      aria-hidden="true"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#E5E5EA] bg-white">
        <CategoryIcon category={zone} className="h-6 w-6" />
      </div>
    </div>
  );
}
