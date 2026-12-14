'use client';

import { usePartList, type SavedPart } from '@/context/PartListContext';
import { PartListIcon } from '@/components/listings/PartListIcon';

export function PartListButton({ part, compact = false, className = '' }: { part: SavedPart; compact?: boolean; className?: string }) {
  const { items, add, remove, ready } = usePartList();
  const saved = items.some(item => item.id === part.id);
  const label = saved ? 'Saqlanganlardan olib tashlash' : 'Saqlanganlarga qo‘shish';

  return <button type="button" aria-pressed={saved} aria-label={label} title={label} disabled={!ready}
    onClick={() => saved ? remove(part.id) : add(part)}
    className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold disabled:opacity-50 ${compact ? 'w-11 shrink-0 px-0' : 'px-2.5'} ${saved ? 'border-[#164E63] bg-[#164E63] text-white' : 'border-[#E4E7EC] bg-white text-[#17212B] hover:bg-[#F7F8FA]'} ${className}`}>
    <PartListIcon kind={saved ? 'saved' : 'add'} size={24} />
    {!compact && <span>{saved ? 'Saqlanganlarda' : 'Saqlash'}</span>}
  </button>;
}
