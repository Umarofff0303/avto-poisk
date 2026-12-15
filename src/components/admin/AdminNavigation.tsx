'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { BarChart3, Banknote, Boxes, Car, ClipboardList, CreditCard, Gauge, LayoutDashboard, ListChecks, Settings, ShieldCheck, Store, Users, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { AdminSettingsSection } from './types';

interface AdminNavigationProps {
  activeView: string;
  activeSection: AdminSettingsSection;
  pendingApplications: number;
  pendingTopUps: number;
  isDirty: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onDiscard: () => void;
  onCloseMobile: () => void;
}

type NavItem = { label: string; view: string; section?: AdminSettingsSection; icon: typeof LayoutDashboard; count?: number };
const groups: Array<{ label: string; items: NavItem[] }> = [
  { label: 'Asosiy', items: [
    { label: 'Umumiy holat', view: 'OVERVIEW', icon: LayoutDashboard },
    { label: 'Analitika', view: 'ANALYTICS', icon: BarChart3 },
  ] },
  { label: 'Bozor', items: [
    { label: 'E’lonlar', view: 'LISTINGS', icon: Boxes },
    { label: 'Avtomobil katalogi', view: 'CATALOG', icon: Car },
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
    { label: 'Sozlamalar', view: 'SETTINGS', section: 'PAYMENT', icon: Settings },
    { label: 'Rollar va ruxsatlar', view: 'ROLES', icon: ShieldCheck },
  ] },
];

function hrefFor(item: NavItem) {
  if (item.view === 'OVERVIEW') return '/admin';
  return `/admin?view=${item.view}${item.section ? `&section=${item.section}` : ''}`;
}

export function AdminNavigation(props: AdminNavigationProps) {
  const router = useRouter();
  const { activeView, activeSection, pendingApplications, pendingTopUps, isDirty, collapsed, mobileOpen, onDiscard, onCloseMobile } = props;
  const [pendingHref, setPendingHref] = useState('');
  const sidebarStyle = { '--admin-sidebar-width': collapsed ? '68px' : '232px' } as CSSProperties;
  const navigate = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (isDirty && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      setPendingHref(href);
      return;
    }
    onCloseMobile();
  };

  return <>
    {mobileOpen && <button type="button" aria-label="Menyuni yopish" onClick={onCloseMobile} className="fixed inset-14 z-40 bg-slate-950/40 lg:hidden" />}
    <aside aria-label="Boshqaruv menyusi" data-collapsed={collapsed} style={sidebarStyle} className={`admin-sidebar fixed inset-y-14 left-0 z-50 flex flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] text-white transition-[transform,width] duration-200 lg:sticky lg:top-14 lg:z-auto lg:h-[calc(100dvh-56px)] lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className={`flex items-center justify-between px-3 pb-3 pt-5 ${collapsed ? 'lg:justify-center' : ''}`}>
        <div className={collapsed ? 'lg:hidden' : ''}><p className="text-xs font-semibold text-white/60">AvtoPoisk</p><p className="mt-1 text-sm font-semibold">Boshqaruv</p></div>
        <button type="button" onClick={onCloseMobile} aria-label="Menyuni yopish" className="grid size-10 place-items-center rounded-md text-white/70 hover:bg-white/10 lg:hidden"><X aria-hidden="true" className="size-4" /></button>
      </div>
      <nav aria-label="Admin bo‘limlari" className="flex-1 space-y-5 px-2 pb-4">
        {groups.map((group) => <section key={group.label}>
          <h2 className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/45 ${collapsed ? 'lg:sr-only' : ''}`}>{group.label}</h2>
          <ul className="space-y-1">{group.items.map((item) => {
            const Icon = item.icon;
            const href = hrefFor(item);
            const active = item.view === activeView && (item.view !== 'SETTINGS' || item.section === activeSection);
            const count = item.view === 'APPLICATIONS' ? pendingApplications : item.view === 'TOPUPS' ? pendingTopUps : 0;
            return <li key={item.label}><Link href={href} title={collapsed ? item.label : undefined} onClick={(event) => navigate(event, href)} aria-label={collapsed ? item.label : undefined} aria-current={active ? 'page' : undefined} className={`relative flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${active ? 'bg-[var(--sidebar-active)] font-medium text-white before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-r before:bg-[#60A5FA]' : 'text-white/75 hover:bg-[var(--sidebar-hover)] hover:text-white'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}>
              <Icon aria-hidden="true" className="size-[18px] shrink-0" />
              <span className={collapsed ? 'lg:hidden' : 'min-w-0 flex-1 truncate'}>{item.label}</span>
              {count > 0 && <span className={`min-w-5 rounded bg-white/10 px-1.5 py-0.5 text-center text-xs tabular-nums text-white ${collapsed ? 'lg:absolute lg:right-1 lg:top-1' : ''}`}>{count}</span>}
            </Link></li>;
          })}</ul>
        </section>)}
      </nav>
      <div className={`border-t border-white/10 p-3 text-xs text-white/50 ${collapsed ? 'lg:hidden' : ''}`}>Avto ehtiyot qismlar bozori</div>
    </aside>
    <ConfirmDialog open={Boolean(pendingHref)} title="O‘zgarishlarni tark etasizmi?" description="Saqlanmagan sozlamalar yo‘qoladi." confirmLabel="Tark etish" tone="danger" onCancel={() => setPendingHref('')} onConfirm={() => { onDiscard(); onCloseMobile(); router.push(pendingHref); setPendingHref(''); }} />
  </>;
}
