'use client';

import { useEffect, useRef, useState } from 'react';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';

const destinations = [
  ['Umumiy holat', 'OVERVIEW'], ['Analitika', 'ANALYTICS'], ['E’lonlar', 'LISTINGS'],
  ['Sotuvchilar', 'SELLERS'], ['Xaridorlar', 'BUYERS'], ['Detal so‘rovlari', 'REQUESTS'],
  ['Moderatsiya', 'APPLICATIONS'], ['To‘lovlar', 'TOPUPS'], ['Tranzaksiyalar', 'TRANSACTIONS'],
  ['Tariflar', 'SETTINGS:MONETIZATION'], ['Sozlamalar', 'SETTINGS:PAYMENT'], ['Rollar va ruxsatlar', 'ROLES'],
] as const;

interface AdminQuickSearchProps { onNavigate: (view: string) => void }

export function AdminQuickSearch({ onNavigate }: AdminQuickSearchProps) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  const select = (destination: string) => {
    setOpen(false);
    onNavigate(destination);
  };

  return <>
    <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Bo‘limlarni qidirish" className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--border)] bg-white px-3 text-sm text-[var(--muted)] hover:border-[var(--border-hover)] hover:text-[var(--foreground)]">
      <Search aria-hidden="true" className="size-4" /><span className="hidden sm:inline">Bo‘limlarni qidirish</span><kbd className="hidden rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] text-[var(--muted)] sm:inline">Ctrl K</kbd>
    </button>
    <dialog ref={dialogRef} aria-label="Admin bo‘limlari" onCancel={(event) => { event.preventDefault(); setOpen(false); }} onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }} className="fixed left-1/2 top-[12vh] z-[71] m-0 w-[calc(100vw-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-[var(--border)] bg-white p-0 backdrop:bg-slate-950/35">
      <Command label="Admin bo‘limlari" loop>
        <div className="flex items-center gap-3 border-b border-[var(--divider)] px-4">
          <Search aria-hidden="true" className="size-4 text-[var(--muted)]" />
          <Command.Input autoFocus aria-label="Bo‘lim nomi" placeholder="Bo‘lim nomini yozing…" className="min-h-12 w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted)]" />
          <button type="button" onClick={() => setOpen(false)} className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--muted)]">Esc</button>
        </div>
        <Command.List className="max-h-[min(60vh,480px)] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-8 text-center text-sm text-[var(--muted)]">Bo‘lim topilmadi.</Command.Empty>
          {destinations.map(([label, view]) => <Command.Item key={`${label}:${view}`} value={label} onSelect={() => select(view)} className="flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm text-[var(--foreground)] data-[selected=true]:bg-[var(--selected)] data-[selected=true]:text-[var(--accent)]">{label}</Command.Item>)}
        </Command.List>
      </Command>
    </dialog>
  </>;
}
