'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';
import { BarChart3, Banknote, Boxes, ClipboardList, CreditCard, Gauge, LayoutDashboard, ListChecks, Settings, ShieldCheck, Store, Users } from 'lucide-react';
import type { AdminSettingsSection } from './types';

interface AdminNavigationProps {
  activeView: string;
  activeSection: AdminSettingsSection;
  pendingApplications: number;
  pendingTopUps: number;
  isDirty: boolean;
  onDiscard: () => void;
}

type NavItem = { label: string; view?: string; section?: AdminSettingsSection; icon: typeof LayoutDashboard; count?: number; unavailable?: string };
const groups: Array<{ label: string; items: NavItem[] }> = [
  { label: 'Asosiy', items: [
    { label: 'Umumiy holat', view: 'OVERVIEW', icon: LayoutDashboard },
    { label: 'Analitika', view: 'ANALYTICS', icon: BarChart3 },
  ] },
  { label: 'Bozor', items: [
    { label: 'E’lonlar', view: 'LISTINGS', icon: Boxes },
    { label: 'Sotuvchilar', view: 'SELLERS', icon: Store },
    { label: 'Xaridorlar', view: 'BUYERS', icon: Users },
    { label: 'Detal so‘rovlari', view: 'REQUESTS', icon: ClipboardList },
    { label: 'Moderatsiya', view: 'APPLICATIONS', icon: ListChecks },
  ] },
  { label: 'Moliya', items: [
    { label: 'To‘lovlar', view: 'TOPUPS', icon: CreditCard },
    { label: 'Tranzaksiyalar', view: 'TRANSACTIONS', icon: Banknote },
    { label: 'Tariflar', view: 'SETTINGS', section: 'MONETIZATION', icon: Gauge },
  ] },
  { label: 'Tizim', items: [
    { label: 'Sozlamalar', view: 'SETTINGS', section: 'MONETIZATION', icon: Settings },
    { label: 'Rollar va ruxsatlar', view: 'ROLES', icon: ShieldCheck },
  ] },
];

function NavigationGroups({ activeView, activeSection, pendingApplications, pendingTopUps, isDirty, onDiscard }: AdminNavigationProps) {
  const protectNavigation = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isDirty || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!window.confirm('Saqlanmagan sozlamalar bor. Sahifani tark etasizmi?')) event.preventDefault();
    else onDiscard();
  };

  return (
    <nav aria-label="Admin bo‘limlari" className="space-y-6">
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="px-3 pb-2 text-xs font-semibold capitalize text-[var(--muted)]">{group.label}</h2>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.view === activeView && (item.view !== 'SETTINGS' || item.section === activeSection);
              return <li key={item.label}>
                {item.view ? (
                  <Link href={item.view === 'SETTINGS' ? '/admin?view=SETTINGS&section=' + (item.section || 'GENERAL') : item.view === 'OVERVIEW' ? '/admin' : '/admin?view=' + item.view} onClick={protectNavigation} aria-current={active ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${active ? 'bg-primary-soft font-medium text-[var(--accent)]' : 'text-[var(--foreground)] hover:bg-slate-100'}`}>
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {(item.view === 'APPLICATIONS' ? pendingApplications : item.view === 'TOPUPS' ? pendingTopUps : item.count || 0) > 0 ? <span className="rounded bg-white px-1.5 py-0.5 text-xs tabular-nums text-[var(--muted)]">{item.view === 'APPLICATIONS' ? pendingApplications : item.view === 'TOPUPS' ? pendingTopUps : item.count}</span> : null}
                  </Link>
                ) : (
                  <div title={item.unavailable} aria-disabled="true" className="flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-slate-400">
                    <Icon aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{item.label}</span>
                    <span className="text-[10px]">Mavjud emas</span>
                  </div>
                )}
              </li>;
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function AdminNavigation(props: AdminNavigationProps) {
  return (
    <aside aria-label="Boshqaruv menyusi" className="shrink-0 border-b border-[var(--border)] bg-[var(--sidebar)] lg:sticky lg:top-14 lg:h-[calc(100dvh-56px)] lg:w-60 lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <div className="hidden px-5 pb-4 pt-6 lg:block">
        <p className="text-sm font-semibold">Boshqaruv</p>
        <p className="mt-1 text-xs text-[var(--muted)]">Avto ehtiyot qismlar bozori</p>
      </div>
      <div className="px-4 py-3 lg:hidden">
        <details>
          <summary className="min-h-10 cursor-pointer list-none rounded-md px-2 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Bo‘limlar</summary>
          <div className="grid gap-5 py-3 sm:grid-cols-2"><NavigationGroups {...props} /></div>
        </details>
      </div>
      <div className="hidden px-3 pb-6 lg:block"><NavigationGroups {...props} /></div>
    </aside>
  );
}
