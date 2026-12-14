'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { AdminApplicationsTab } from './AdminApplicationsTab';
import { AdminCatalogModerationTab } from './AdminCatalogModerationTab';
import { AdminDataExplorer } from './AdminDataExplorer';
import { AdminMonetizationTab } from './AdminMonetizationTab';
import { AdminNavigation } from './AdminNavigation';
import { AdminOverview } from './AdminOverview';
import { AdminRolesTab } from './AdminRolesTab';
import { AdminSellersTab } from './AdminSellersTab';
import { AdminTopUpsTab } from './AdminTopUpsTab';
import { useAdminWorkspaceData } from './useAdminWorkspaceData';
import type { AdminSettingsSection } from './types';

const PAGE_INFO: Record<string, { title: string; subtitle: string }> = {
  OVERVIEW: { title: 'Umumiy holat', subtitle: 'AvtoPoisk bozorining joriy ko‘rsatkichlari' },
  ANALYTICS: { title: 'Analitika', subtitle: 'Natijasiz qidiruvlar va xaridor talabi' },
  LISTINGS: { title: 'E’lonlar', subtitle: 'Platformadagi e’lonlar ro‘yxati' },
  SELLERS: { title: 'Sotuvchilar', subtitle: 'Sotuvchi hisoblari va do‘konlar' },
  BUYERS: { title: 'Xaridorlar', subtitle: 'Xaridor hisoblari va faolligi' },
  REQUESTS: { title: 'Detal so‘rovlari', subtitle: 'Xaridorlar qoldirgan ehtiyot qism so‘rovlari' },
  APPLICATIONS: { title: 'Moderatsiya', subtitle: 'Sotuvchi arizalarini ko‘rib chiqish' },
  TOPUPS: { title: 'To‘lovlar', subtitle: 'Sotuvchilar yuborgan to‘lov cheklari' },
  TRANSACTIONS: { title: 'Tranzaksiyalar', subtitle: 'Hamyon bo‘yicha yakunlangan amallar' },
  SETTINGS: { title: 'Sozlamalar va tariflar', subtitle: 'Platforma to‘lovlari, kurslar va rekvizitlar' },
  ROLES: { title: 'Rollar va ruxsatlar', subtitle: 'Hisob rollarini boshqarish' },
  CATALOG: { title: 'Avtomobil katalogi', subtitle: 'Brendlar va modellar ro‘yxatini kengaytirish' },
};

export function AdminWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const data = useAdminWorkspaceData();
  const requestedView = searchParams.get('view') || 'OVERVIEW';
  const view = PAGE_INFO[requestedView] ? requestedView : 'OVERVIEW';
  const requestedSection = searchParams.get('section') || 'MONETIZATION';
  const validSections: AdminSettingsSection[] = ['MONETIZATION', 'RATES', 'PAYMENT'];
  const settingsSection = validSections.includes(requestedSection as AdminSettingsSection) ? requestedSection as AdminSettingsSection : 'MONETIZATION';
  const pendingApplications = useMemo(() => data.applications.filter((item) => item.status === 'PENDING').length, [data.applications]);
  const unsaved = JSON.stringify(data.config) !== JSON.stringify(data.savedConfig);
  const goTo = (nextView: string) => router.push(nextView === 'OVERVIEW' ? '/admin' : `/admin?view=${nextView}`, { scroll: false });
  const changeSettingsSection = (section: AdminSettingsSection) => router.push('/admin?view=SETTINGS&section=' + section, { scroll: false });
  const page = PAGE_INFO[view];

  return (
    <div className="admin-root flex flex-col lg:flex-row min-h-[calc(100dvh-56px)] bg-[var(--surface-muted)] text-[var(--foreground)]">
      <a href="#admin-main" className="sr-only z-50 rounded bg-white p-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-16 focus:ring-2 focus:ring-primary">Asosiy mazmunga o‘tish</a>
      <AdminNavigation activeView={view} activeSection={settingsSection} pendingApplications={pendingApplications} pendingTopUps={data.pendingTopUps.length} isDirty={unsaved} onDiscard={() => data.setConfig(data.savedConfig)} />
      <main id="admin-main" className="min-w-0 flex-1 px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-8">
        <div className="mx-auto max-w-[1440px]">
          <header className="mb-7 flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">{page.title}</h1>
              <p className="mt-1.5 text-sm text-[var(--muted)]">{page.subtitle}</p>
            </div>
            <div className="flex items-center gap-3">
              {view === 'LISTINGS' && <button type="button" onClick={() => goTo('CATALOG')} className="min-h-10 rounded-md border border-[var(--border)] px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Katalogni boshqarish</button>}
              <button type="button" onClick={() => { if (unsaved && !window.confirm('Saqlanmagan sozlamalar bor. Ma’lumotlarni yangilasangiz, ular yo‘qoladi. Davom etasizmi?')) return; void data.reload(); }} disabled={data.loading} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--border)] px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-wait disabled:opacity-60">
                <RefreshCw aria-hidden="true" className={`size-4 ${data.loading ? 'animate-spin' : ''}`} />Yangilash
              </button>
            </div>
          </header>

          {data.error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">{data.error}<button type="button" onClick={() => void data.reload()} className="font-semibold underline">Qayta urinish</button></div>}

          {view === 'OVERVIEW' && (data.overview ? <AdminOverview data={data.overview} onOpen={goTo} unmatchedCount={data.analyticsAvailable ? data.totalUnmatchedCount : null} /> : <p role="status" className="py-8 text-sm text-[var(--muted)]">{data.loading ? 'Ko‘rsatkichlar yuklanmoqda…' : 'Ko‘rsatkichlar yuklanmadi. Qayta urinib ko‘ring.'}</p>)}
          {view === 'ANALYTICS' && <AdminAnalyticsTab unmatchedQueries={data.unmatchedQueries} totalUnmatchedCount={data.totalUnmatchedCount} uniqueQueriesCount={data.uniqueQueriesCount} available={data.analyticsAvailable} />}
          {view === 'LISTINGS' && <AdminDataExplorer key="listings" initialTable="listings" />}
          {view === 'SELLERS' && <AdminSellersTab key={view} sellers={data.sellers} applications={data.applications} pendingApplicationsCount={pendingApplications} onOpenApplications={() => goTo('APPLICATIONS')} onReload={data.reload} initialRoleFilter="SELLER" />}
          {view === 'BUYERS' && <AdminSellersTab key={view} sellers={data.sellers} applications={data.applications} pendingApplicationsCount={pendingApplications} onOpenApplications={() => goTo('APPLICATIONS')} onReload={data.reload} initialRoleFilter="BUYER" />}
          {view === 'ROLES' && <AdminRolesTab />}
          {view === 'REQUESTS' && <AdminDataExplorer key="requests" initialTable="requests" />}
          {view === 'APPLICATIONS' && <AdminApplicationsTab applications={data.applications} sellersCount={data.sellers.filter((item) => item.role === 'SELLER').length} onReload={data.reload} />}
          {view === 'TOPUPS' && <AdminTopUpsTab pendingTopUps={data.pendingTopUps} setPendingTopUps={data.setPendingTopUps} onReload={data.reload} />}
          {view === 'TRANSACTIONS' && <AdminDataExplorer key="walletTransactions" initialTable="walletTransactions" />}
          {view === 'SETTINGS' && (!data.configLoaded ? <p role="status" className="py-8 text-sm text-[var(--muted)]">{data.loading ? 'Sozlamalar yuklanmoqda…' : 'Sozlamalar yuklanmadi. Qayta urinib ko‘ring.'}</p> : <AdminMonetizationTab key={settingsSection} config={data.config} setConfig={data.setConfig} savedConfig={data.savedConfig} onSaved={data.setSavedConfig} initialSection={settingsSection} onSectionChange={changeSettingsSection} />)}
          {view === 'CATALOG' && <AdminCatalogModerationTab pendingListings={data.pendingListings} />}
        </div>
      </main>
    </div>
  );
}
