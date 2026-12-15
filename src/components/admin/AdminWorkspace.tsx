'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { PanelLeft, RefreshCw } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { AdminApplicationsTab } from './AdminApplicationsTab';
import { AdminCatalogModerationTab } from './AdminCatalogModerationTab';
import { AdminDataExplorer } from './AdminDataExplorer';
import { AdminMonetizationTab } from './AdminMonetizationTab';
import { AdminNavigation } from './AdminNavigation';
import { AdminOverview } from './AdminOverview';
import { AdminQuickSearch } from './AdminQuickSearch';
import { AdminRolesTab } from './AdminRolesTab';
import { AdminSellersTab } from './AdminSellersTab';
import { AdminTopUpsTab } from './AdminTopUpsTab';
import { useAdminWorkspaceData } from './useAdminWorkspaceData';
import type { AdminSettingsSection } from './types';

const PAGE_INFO: Record<string, { title: string; subtitle: string }> = {
  OVERVIEW: { title: 'Umumiy holat', subtitle: 'Platformaning asosiy ko‘rsatkichlari va so‘nggi faollik' },
  ANALYTICS: { title: 'Analitika', subtitle: 'Natijasiz qidiruvlar va xaridor talabi' },
  LISTINGS: { title: 'E’lonlar', subtitle: 'Platformadagi e’lonlar ro‘yxati' },
  SELLERS: { title: 'Sotuvchilar', subtitle: 'Sotuvchi hisoblari va do‘konlar' },
  BUYERS: { title: 'Xaridorlar', subtitle: 'Xaridor hisoblari va faolligi' },
  REQUESTS: { title: 'Detal so‘rovlari', subtitle: 'Xaridorlar qoldirgan ehtiyot qism so‘rovlari' },
  APPLICATIONS: { title: 'Moderatsiya', subtitle: 'Sotuvchi arizalarini ko‘rib chiqish' },
  TOPUPS: { title: 'To‘lovlar', subtitle: 'Sotuvchilar yuborgan to‘lov cheklari' },
  TRANSACTIONS: { title: 'Tranzaksiyalar', subtitle: 'Hamyon bo‘yicha yakunlangan amallar' },
  SETTINGS: { title: 'Sozlamalar', subtitle: 'Tariflar, valyuta kursi va to‘lov rekvizitlari' },
  ROLES: { title: 'Rollar va ruxsatlar', subtitle: 'Administrator va sotuvchi hisoblarini boshqarish' },
  CATALOG: { title: 'Avtomobil katalogi', subtitle: 'Brendlar, modellar va detal mosligi' },
};

export function AdminWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status: authStatus } = useSession();
  const data = useAdminWorkspaceData(authStatus === 'authenticated');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmRefresh, setConfirmRefresh] = useState(false);
  const requestedView = searchParams.get('view') || 'OVERVIEW';
  const view = PAGE_INFO[requestedView] ? requestedView : 'OVERVIEW';
  const requestedSection = searchParams.get('section') || 'MONETIZATION';
  const validSections: AdminSettingsSection[] = ['MONETIZATION', 'RATES', 'PAYMENT'];
  const settingsSection = validSections.includes(requestedSection as AdminSettingsSection) ? requestedSection as AdminSettingsSection : 'MONETIZATION';
  const pendingApplications = useMemo(() => data.applications.filter((item) => item.status === 'PENDING').length, [data.applications]);
  const unsaved = JSON.stringify(data.config) !== JSON.stringify(data.savedConfig);
  const goTo = (destination: string) => {
    const [nextView, section] = destination.split(':');
    const query = nextView === 'OVERVIEW' ? '' : `?view=${nextView}${section ? `&section=${section}` : ''}`;
    router.push(`/admin${query}`, { scroll: false });
    setMobileOpen(false);
  };
  const changeSettingsSection = (section: AdminSettingsSection) => router.push(`/admin?view=SETTINGS&section=${section}`, { scroll: false });
  const toggleNavigation = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) setCollapsed((value) => !value);
    else setMobileOpen((value) => !value);
  };
  const page = PAGE_INFO[view];
  const errorKey = view === 'OVERVIEW' ? 'overview' : view === 'ANALYTICS' ? 'analytics' : ['SELLERS', 'BUYERS', 'ROLES'].includes(view) ? 'sellers' : view === 'APPLICATIONS' ? 'applications' : view === 'TOPUPS' ? 'topup' : view === 'SETTINGS' ? 'config' : view === 'CATALOG' ? 'listings' : '';
  const pageError = view === 'CATALOG' ? data.errors.listings || data.errors.fitments : errorKey ? data.errors[errorKey] : '';

  useEffect(() => { setCollapsed(localStorage.getItem('avtopoisk-admin-sidebar') === 'collapsed'); }, []);
  useEffect(() => { localStorage.setItem('avtopoisk-admin-sidebar', collapsed ? 'collapsed' : 'expanded'); }, [collapsed]);

  return <div className="admin-root min-h-[calc(100dvh-56px)] bg-[var(--background)] text-[var(--foreground)]">
    <a href="#admin-main" className="sr-only z-50 rounded bg-white p-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-16">Asosiy mazmunga o‘tish</a>
    <div className="flex min-h-[calc(100dvh-56px)]">
      <AdminNavigation activeView={view} activeSection={settingsSection} pendingApplications={pendingApplications} pendingTopUps={data.pendingTopUps.length} isDirty={unsaved} collapsed={collapsed} mobileOpen={mobileOpen} onDiscard={() => data.setConfig(data.savedConfig)} onCloseMobile={() => setMobileOpen(false)} />
      <main id="admin-main" aria-busy={data.loading} className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-14 z-30 border-b border-[var(--divider)] bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex min-h-16 max-w-[1680px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button type="button" onClick={toggleNavigation} aria-label="Navigatsiyani ochish yoki toraytirish" className="grid size-10 shrink-0 place-items-center rounded-md border border-[var(--border)] text-[var(--secondary)] hover:bg-[var(--surface-muted)]"><PanelLeft aria-hidden="true" className="size-4" /></button>
            <div className="min-w-0 flex-1"><p className="hidden text-xs text-[var(--muted)] sm:block">AvtoPoisk <span aria-hidden="true">/</span> Boshqaruv</p><h1 className="admin-page-title truncate text-base font-semibold sm:mt-0.5 sm:text-lg">{page.title}</h1></div>
            <span className="hidden text-xs text-[var(--muted)] xl:block">{data.lastUpdatedAt ? `Tekshirildi ${new Intl.DateTimeFormat('uz-UZ', { hour: '2-digit', minute: '2-digit' }).format(data.lastUpdatedAt)}` : 'Ma’lumotlar kutilmoqda'}</span>
            <AdminQuickSearch onNavigate={goTo} />
            <button type="button" onClick={() => unsaved ? setConfirmRefresh(true) : void data.reload()} disabled={data.loading} aria-label="Ma’lumotlarni yangilash" className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--border)] px-3 text-sm font-medium hover:bg-[var(--surface-muted)] disabled:cursor-wait disabled:opacity-60"><RefreshCw aria-hidden="true" className={`size-4 ${data.loading ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">Yangilash</span></button>
          </div>
          <p className="mx-auto block max-w-[1680px] px-4 pb-2 text-xs text-[var(--muted)] sm:hidden">{page.subtitle}</p>
        </div>
        <div className="mx-auto w-full max-w-[1680px] flex-1 px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-6">
          <p className="mb-4 hidden text-sm text-[var(--muted)] sm:block">{page.subtitle}</p>
          {pageError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{pageError}<button type="button" onClick={() => void data.reload()} className="min-h-9 rounded px-2 font-semibold underline">Qayta urinish</button></div>}
          {view === 'OVERVIEW' && <AdminOverview data={data.overview} onOpen={goTo} unmatchedCount={!data.loading && data.analyticsAvailable ? data.totalUnmatchedCount : null} pendingApplications={!data.loading && !data.errors.applications ? pendingApplications : null} pendingPayments={!data.loading && !data.errors.topup ? data.pendingTopUps.length : null} fitmentCount={!data.loading && !data.errors.fitments ? data.fitmentCount : null} loading={data.loading} />}
          {view === 'ANALYTICS' && !data.errors.analytics && <AdminAnalyticsTab unmatchedQueries={data.unmatchedQueries} totalUnmatchedCount={data.totalUnmatchedCount} uniqueQueriesCount={data.uniqueQueriesCount} available={data.analyticsAvailable} />}
          {view === 'LISTINGS' && <AdminDataExplorer key="listings" initialTable="listings" />}
          {view === 'SELLERS' && !data.errors.sellers && <AdminSellersTab key={view} sellers={data.sellers} applications={data.applications} pendingApplicationsCount={pendingApplications} onOpenApplications={() => goTo('APPLICATIONS')} onReload={data.reload} initialRoleFilter="SELLER" />}
          {view === 'BUYERS' && !data.errors.sellers && <AdminSellersTab key={view} sellers={data.sellers} applications={data.applications} pendingApplicationsCount={pendingApplications} onOpenApplications={() => goTo('APPLICATIONS')} onReload={data.reload} initialRoleFilter="BUYER" />}
          {view === 'ROLES' && !data.errors.sellers && <AdminRolesTab users={data.sellers} reload={data.reloadAccounts} />}
          {view === 'REQUESTS' && <AdminDataExplorer key="requests" initialTable="requests" />}
          {view === 'APPLICATIONS' && !data.errors.applications && <AdminApplicationsTab applications={data.applications} onReload={data.reload} />}
          {view === 'TOPUPS' && !data.errors.topup && <AdminTopUpsTab pendingTopUps={data.pendingTopUps} setPendingTopUps={data.setPendingTopUps} onReload={data.reload} />}
          {view === 'TRANSACTIONS' && <AdminDataExplorer key="walletTransactions" initialTable="walletTransactions" />}
          {view === 'SETTINGS' && (!data.configLoaded ? !data.errors.config && <p role="status" className="py-8 text-sm text-[var(--muted)]">{data.loading ? 'Sozlamalar yuklanmoqda…' : 'Sozlamalar hozircha mavjud emas.'}</p> : <AdminMonetizationTab key={settingsSection} config={data.config} setConfig={data.setConfig} savedConfig={data.savedConfig} onSaved={data.setSavedConfig} initialSection={settingsSection} onSectionChange={changeSettingsSection} />)}
          {view === 'CATALOG' && <AdminCatalogModerationTab pendingListings={data.pendingListings} listingError={data.errors.listings} />}
        </div>
      </main>
    </div>
    <ConfirmDialog open={confirmRefresh} title="Sozlamalarni bekor qilasizmi?" description="Yangilashdan oldin saqlanmagan o‘zgarishlarni bekor qilish kerak." confirmLabel="Bekor qilib yangilash" tone="danger" onCancel={() => setConfirmRefresh(false)} onConfirm={() => { data.setConfig(data.savedConfig); setConfirmRefresh(false); void data.reload(); }} />
  </div>;
}
