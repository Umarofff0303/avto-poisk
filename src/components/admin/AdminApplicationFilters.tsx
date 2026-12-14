'use client';

import { CheckCircle2, Clock3, Search, XCircle } from 'lucide-react';
import type { AdminApplication } from './types';

type ApplicationStatus = 'ALL' | AdminApplication['status'];

interface AdminApplicationFiltersProps {
  applications: AdminApplication[];
  filter: ApplicationStatus;
  onFilterChange: (filter: ApplicationStatus) => void;
  search: string;
  onSearchChange: (search: string) => void;
}

const options: Array<{ value: ApplicationStatus; label: string }> = [
  { value: 'ALL', label: 'Barchasi' },
  { value: 'PENDING', label: 'Kutilmoqda' },
  { value: 'APPROVED', label: 'Tasdiqlangan' },
  { value: 'REJECTED', label: 'Rad etilgan' },
];

export function AdminApplicationFilters({ applications, filter, onFilterChange, search, onSearchChange }: AdminApplicationFiltersProps) {
  const count = (status: ApplicationStatus) => status === 'ALL'
    ? applications.length
    : applications.filter((item) => item.status === status).length;

  return (
    <div className="flex flex-col gap-4 border-b border-[var(--border)] py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = filter === option.value;
          const Icon = option.value === 'PENDING' ? Clock3 : option.value === 'APPROVED' ? CheckCircle2 : option.value === 'REJECTED' ? XCircle : null;
          return (
            <button key={option.value} type="button" onClick={() => onFilterChange(option.value)} aria-pressed={active}
              className={`inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium ${active ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-slate-200'}`}>
              {Icon && <Icon aria-hidden="true" className="size-4" />}
              {option.label}<span className="text-xs tabular-nums opacity-75">{count(option.value)}</span>
            </button>
          );
        })}
      </div>
      <label className="relative block w-full sm:max-w-sm">
        <span className="sr-only">Arizalarni qidirish</span>
        <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
        <input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Do‘kon, telefon yoki hudud…"
          className="min-h-10 w-full rounded-md border border-[var(--border)] pl-9 pr-3 text-sm focus-visible:outline-[var(--accent)]" />
      </label>
    </div>
  );
}
