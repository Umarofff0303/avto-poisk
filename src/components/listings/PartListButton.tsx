'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { usePartList, type SavedPart } from '@/context/PartListContext';
import { getPartShapeKind, PartShapeIcon } from '@/components/listings/PartShapeIcon';

export function PartListButton({
  part,
  compact = false,
  className = '',
}: {
  part: SavedPart;
  compact?: boolean;
  className?: string;
}) {
  const { items, add, remove, ready } = usePartList();
  const [adding, setAdding] = useState(false);
  const animationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = items.some((item) => item.id === part.id);
  const shape = getPartShapeKind(part.category, part.title);

  useEffect(() => () => { if (animationTimer.current) clearTimeout(animationTimer.current); }, []);

  function togglePart() {
    if (saved) {
      if (animationTimer.current) clearTimeout(animationTimer.current);
      setAdding(false);
      remove(part.id);
      return;
    }

    add(part);
    setAdding(true);
    if (animationTimer.current) clearTimeout(animationTimer.current);
    animationTimer.current = setTimeout(() => setAdding(false), 680);
  }

  const label = saved ? 'Avto ro‘yxatda' : 'Avto ro‘yxatga qo‘shish';

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      disabled={!ready}
      onClick={togglePart}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded border text-[11px] font-semibold transition-colors disabled:opacity-60 ${
        compact ? 'w-9 shrink-0 px-0' : 'px-2.5'
      } ${adding ? 'part-add-button-pulse' : ''} ${
        saved
          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-blue-100'
          : 'border-[var(--border)] bg-white text-[var(--foreground)] hover:border-[var(--border-hover)] hover:bg-slate-50'
      } ${className}`}
    >
      {saved && !adding
        ? <Check size={15} aria-hidden="true" className="part-added-check" />
        : <PartShapeIcon category={part.category} title={part.title} size={15} className={adding ? `part-add-shape part-add-${shape}` : ''} />}
      {!compact && <span>{label}</span>}
    </button>
  );
}
