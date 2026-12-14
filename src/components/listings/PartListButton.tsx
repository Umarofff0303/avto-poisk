'use client';

import { Heart } from 'lucide-react';
import { usePartList, type SavedPart } from '@/context/PartListContext';

export function PartListButton({ part, compact = false, className = '' }: { part: SavedPart; compact?: boolean; className?: string }) {
  const { items, add, remove, ready } = usePartList();
  const saved = items.some(item => item.id === part.id);
  const label = saved ? 'Saralanganlardan olib tashlash' : 'Saralanganlarga qo‘shish';

  return <button type="button" aria-pressed={saved} aria-label={label} title={label} disabled={!ready}
    onClick={() => saved ? remove(part.id) : add(part)}
    className={`inline-flex h-11 items-center justify-center gap-1.5 rounded border text-xs font-semibold disabled:opacity-50 ${compact ? 'w-11 shrink-0 px-0' : 'px-2.5'} ${saved ? 'border-[#0A1F44] bg-[#EAF6FF] text-[#0A1F44]' : 'border-[#E2E5EA] bg-white text-[#182230] hover:bg-[#F0F2F5]'} ${className}`}>
    <Heart size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
    {!compact && <span>{saved ? 'Saralanganlarda' : 'Saralanganlarga'}</span>}
  </button>;
}
