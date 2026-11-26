'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Car,
  Database,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AdminDataExplorer } from '@/components/admin/AdminDataExplorer';
import { AdminMonetizationTab } from '@/components/admin/AdminMonetizationTab';
import { AdminTopUpsTab } from '@/components/admin/AdminTopUpsTab';
import { AdminApplicationsTab } from '@/components/admin/AdminApplicationsTab';
import { AdminSellersTab } from '@/components/admin/AdminSellersTab';
import { AdminCatalogModerationTab } from '@/components/admin/AdminCatalogModerationTab';
import { AdminAnalyticsTab } from '@/components/admin/AdminAnalyticsTab';
import { AdminAdminsTab } from '@/components/admin/AdminAdminsTab';
import type {
  AdminAccount,
  AdminApplication,
  AdminSeller,
  AdminTabId,
  ModerationListing,
  PendingTopUp,
  SystemConfigState,
  UnmatchedQueryItem,
} from '@/components/admin/types';

export const dynamic = 'force-dynamic';

export default function SuperAdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTabId>('MONETIZATION');
  const [adminLoading, setAdminLoading] = useState(true);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);

  const [adminList, setAdminList] = useState<AdminAccount[]>([]);
  const [unmatchedQueries, setUnmatchedQueries] = useState<UnmatchedQueryItem[]>([]);
  const [totalUnmatchedCount, setTotalUnmatchedCount] = useState(0);

  const [config, setConfig] = useState<SystemConfigState>({
    chargeMode: 'FREE',
    freeListingLimit: 20,
    fixedFeeAmount: 5000,
    percentageRate: 2.0,
    usdToUzsRate: 12800,
    manualOverride: false,
    adminCardNumber: '8600 0000 0000 0000',
    adminCardName: 'AvtoPoisk Rasmiy Admin',
  });

  const [pendingTopUps, setPendingTopUps] = useState<PendingTopUp[]>([]);
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [pendingListings, setPendingListings] = useState<ModerationListing[]>([]);
  const [applications, setApplications] = useState<AdminApplication[]>([]);

  const loadAdmins = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/admins');
      if (res.ok) {
        const data = await res.json();
        setAdminList(data.admins || []);
      }
    } catch {
      /* Admin list failure surfaces via individual actions if needed. */
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    setAdminLoading(true);
    setAdminLoadError(null);
    try {
      const [cfgRes, topRes, listRes, sellerRes, appRes, analyticsRes] = await Promise.all([
        fetch('/api/admin/config'),
        fetch('/api/admin/topup'),
        fetch('/api/admin/listings'),
        fetch('/api/admin/sellers'),
        fetch('/api/admin/applications'),
        fetch('/api/admin/unmatched-queries').catch(() => null),
      ]);

      const failedResponse = [cfgRes, topRes, listRes, sellerRes, appRes].find((response) => !response.ok);
      if (failedResponse) throw new Error(`Admin ma’lumotlarini yuklab bo‘lmadi (${failedResponse.status}).`);

      const [cfgData, topData, listData, sellerData, appData] = await Promise.all([
        cfgRes.json(),
        topRes.json(),
        listRes.json(),
        sellerRes.json(),
        appRes.json(),
      ]);

      setConfig(cfgData);
      setPendingTopUps(topData.pendingTopUps || []);
      setPendingListings(listData.listings || []);
      setSellers(Array.isArray(sellerData) ? sellerData : []);
      setApplications(appData.applications || []);

      if (analyticsRes && analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        setUnmatchedQueries(analyticsData.topQueries || []);
        setTotalUnmatchedCount(analyticsData.totalUnmatchedCount || 0);
      }

      await loadAdmins();
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setAdminLoadError(err instanceof Error ? err.message : 'Admin ma’lumotlarini yuklashda xatolik yuz berdi.');
    } finally {
      setAdminLoading(false);
    }
  }, [loadAdmins]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const pendingApplicationsCount = applications.filter((a) => a.status === 'PENDING').length;
  const activeSellersCount = sellers.filter((s) => s.role === 'SELLER').length;

  const navTabs: Array<[AdminTabId, string, React.ComponentType<{ className?: string }>, string]> = [
    ['MONETIZATION', 'SystemConfig', Settings, ''],
    ['TOPUPS', 'To‘lovlar', Receipt, pendingTopUps.length ? String(pendingTopUps.length) : ''],
    ['APPLICATIONS', 'Sotuvchi arizalari', Building2, pendingApplicationsCount ? String(pendingApplicationsCount) : String(applications.length)],
    ['SELLERS', 'Sotuvchilar', Users, String(activeSellersCount)],
    ['CATALOG', 'E’lonlar moderatsiyasi', Car, String(pendingListings.length)],
    ['ANALYTICS', 'Bozor tahlili', BarChart3, String(unmatchedQueries.length)],
    ['ADMINS', 'Adminlar', ShieldCheck, adminList.length ? String(adminList.length) : ''],
    ['DATABASE', 'Loyiha bazasi', Database, ''],
  ];

  return (
    <div className="min-h-screen bg-[#F5F5F7] pb-20">
      {/* Admin Top Navbar */}
      <div className="border-b border-[var(--border)] bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="rounded bg-[var(--accent)] p-2 text-white">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-[var(--foreground)]">
                AvtoPoisk Super Admin
              </h1>
              <p className="text-xs text-[var(--muted)]">
                Monetizatsiya, Humo/Uzcard to‘lovlari va katalog boshqaruvi
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={adminLoading}
            onClick={() => void loadAdminData()}
            className="inline-flex items-center space-x-1.5 rounded border border-[var(--border)] bg-[#F5F5F7] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
            <span>Yangilash</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {adminLoadError && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded border border-rose-200 bg-white p-4 text-sm">
            <span>{adminLoadError}</span>
            <button type="button" onClick={() => void loadAdminData()} className="rounded border border-[var(--border)] px-3 py-2 text-xs font-semibold">
              Qayta yuklash
            </button>
          </div>
        )}
        {adminLoading && (
          <div role="status" className="mb-5 rounded border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">
            Admin ma’lumotlari yuklanmoqda…
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-7">
          <aside aria-label="Admin navigatsiyasi" className="h-fit rounded-md border border-[var(--border)] bg-white p-3 lg:sticky lg:top-24">
            <div className="mb-3 hidden border-b border-slate-100 px-2 pb-3 lg:block">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">AvtoPoisk</p>
              <h2 className="mt-1 text-base font-bold text-[var(--foreground)]">Admin boshqaruvi</h2>
            </div>
            <nav aria-label="Boshqaruv bo‘limlari" className="flex gap-1 overflow-x-auto lg:flex-col">
              {navTabs.map(([tab, label, Icon, badge]) => (
                <button
                  key={tab}
                  type="button"
                  aria-current={activeTab === tab ? 'page' : undefined}
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded px-3 text-left text-xs font-semibold lg:w-full ${
                    activeTab === tab
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                      : 'text-[var(--foreground)] hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap lg:flex-1">{label}</span>
                  {badge && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </aside>

          <div className="min-w-0 space-y-6">
            {activeTab === 'MONETIZATION' && (
              <AdminMonetizationTab config={config} setConfig={setConfig} />
            )}
            {activeTab === 'TOPUPS' && (
              <AdminTopUpsTab pendingTopUps={pendingTopUps} setPendingTopUps={setPendingTopUps} />
            )}
            {activeTab === 'APPLICATIONS' && (
              <AdminApplicationsTab
                applications={applications}
                sellersCount={sellers.length}
                onReload={loadAdminData}
              />
            )}
            {activeTab === 'SELLERS' && (
              <AdminSellersTab
                sellers={sellers}
                pendingApplicationsCount={pendingApplicationsCount}
                onOpenApplications={() => setActiveTab('APPLICATIONS')}
                onReload={loadAdminData}
              />
            )}
            {activeTab === 'CATALOG' && (
              <AdminCatalogModerationTab
                pendingListings={pendingListings}
                pendingApplicationsCount={pendingApplicationsCount}
                activeSellersCount={activeSellersCount}
                pendingTopUpsCount={pendingTopUps.length}
              />
            )}
            {activeTab === 'ANALYTICS' && (
              <AdminAnalyticsTab
                unmatchedQueries={unmatchedQueries}
                totalUnmatchedCount={totalUnmatchedCount}
              />
            )}
            {activeTab === 'ADMINS' && (
              <AdminAdminsTab adminList={adminList} onReloadAdmins={loadAdmins} />
            )}
            {activeTab === 'DATABASE' && <AdminDataExplorer />}
          </div>
        </div>
      </div>
    </div>
  );
}
