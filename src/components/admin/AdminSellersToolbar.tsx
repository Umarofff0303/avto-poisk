'use client';

import { Plus, Search } from 'lucide-react';
import type { AdminSeller } from './types';

type RoleFilter = 'ALL' | AdminSeller['role'];

interface AdminSellersToolbarProps {
  pendingApplications: number;
  roleFilter: RoleFilter;
  onRoleFilterChange: (filter: RoleFilter) => void;
  roleCounts: Record<RoleFilter, number>;
  search: string;
  onSearchChange: (search: string) => void;
  onOpenApplications: () => void;
  onCreate: () => void;
}

const roleFilters: Array<{ key: RoleFilter; label: string }> = [
  { key: 'ALL', label: 'Barchasi' }, { key: 'SELLER', label: 'Sotuvchilar' },
  { key: 'BUYER', label: 'Xaridorlar' }, { key: 'ADMIN', label: 'Adminlar' },
];

export function AdminSellersToolbar(props: AdminSellersToolbarProps) {
  const { pendingApplications, roleFilter, onRoleFilterChange, roleCounts, search, onSearchChange, onOpenApplications, onCreate } = props;
  return (
    <div className="space-y-4">
      {pendingApplications > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-y border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-sm font-medium text-amber-900">Ko‘rib chiqilishi kerak bo‘lgan arizalar: {pendingApplications}</p>
        <button type="button" onClick={onOpenApplications} className="min-h-9 rounded-md border border-amber-300 px-3 text-sm font-medium text-amber-900 hover:bg-amber-100">Arizalarni ko‘rish</button>
      </div>}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {roleFilters.map(({ key, label }) => <button key={key} type="button" aria-pressed={roleFilter === key} onClick={() => onRoleFilterChange(key)} className={`inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium ${roleFilter === key ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-slate-200'}`}>
            {label}<span className="text-xs tabular-nums opacity-75">{roleCounts[key]}</span>
          </button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none"><span className="sr-only">Foydalanuvchilarni qidirish</span><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" /><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Ism, email yoki telefon…" className="min-h-10 w-full rounded-md border border-[var(--border)] pl-9 pr-3 text-sm" /></label>
          <button type="button" onClick={onCreate} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[var(--accent)] px-3 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"><Plus aria-hidden="true" className="size-4" />Yangi sotuvchi</button>
        </div>
      </div>
    </div>
  );
}
