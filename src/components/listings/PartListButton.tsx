'use client';

import { usePartList, type SavedPart } from '@/context/PartListContext';
import { PartListIcon } from '@/components/listings/PartListIcon';

export type PartListButtonVariant = 'default' | 'action';
type ButtonPresentation = 'compact' | PartListButtonVariant;

const TONE_STYLES: Record<ButtonPresentation, { idle: string; saved: string }> = {
  compact: {
    idle: 'border-[#E2E5EA] bg-white/95 text-[#17212B] hover:border-[#164E63] hover:text-[#164E63]',
    saved: 'border-[#164E63] bg-[#164E63] text-white hover:bg-[#123F50]',
  },
  action: {
    idle: 'border-[#E4E7EC] bg-white text-[#17212B] hover:border-[#164E63] hover:text-[#164E63]',
    saved: 'border-[#164E63] bg-[#E2EAF0] text-[#164E63] hover:bg-[#D5E1EB]',
  },
  default: {
    idle: 'border-[#E4E7EC] bg-white text-[#17212B] hover:border-[#164E63] hover:bg-[#F7F8FA]',
    saved: 'border-[#164E63] bg-[#164E63] text-white hover:bg-[#123F50]',
  },
};

const SIZE_STYLES: Record<ButtonPresentation, { layout: string; iconSize: number }> = {
  compact: { layout: 'h-11 w-11 shrink-0 px-0 text-xs', iconSize: 20 },
  action: { layout: 'min-h-11 gap-1.5 px-2 text-[11px]', iconSize: 17 },
  default: { layout: 'h-11 gap-1.5 px-3 text-xs', iconSize: 19 },
};

/** Toggle button for adding or removing a spare part listing in the buyer cart. */
export function PartListButton({
  part,
  compact = false,
  variant = 'default',
  className = '',
}: {
  part: SavedPart;
  compact?: boolean;
  variant?: PartListButtonVariant;
  className?: string;
}) {
  const { items, add, remove, ready } = usePartList();
  const saved = items.some(item => item.id === part.id);
  const label = saved ? 'Savatdan olib tashlash' : 'Savatga qo‘shish';
  const mode: ButtonPresentation = compact ? 'compact' : variant;
  const { layout, iconSize } = SIZE_STYLES[mode];
  const tone = TONE_STYLES[mode][saved ? 'saved' : 'idle'];

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      disabled={!ready}
      onClick={() => (saved ? remove(part.id) : add(part))}
      className={`inline-flex items-center justify-center rounded-md border font-semibold transition-colors disabled:opacity-50 ${layout} ${tone} ${className}`}
    >
      <PartListIcon kind={saved ? 'saved' : 'add'} size={iconSize} />
      {!compact && <span className="whitespace-nowrap">{saved ? 'Savatda' : 'Savatga qo‘shish'}</span>}
    </button>
  );
}
