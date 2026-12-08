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
  Users,
} from 'lucide-react';
import { AdminDataExplorer } from '@/components/admin/AdminDataExplorer';
import { AdminMonetizationTab } from '@/components/admin/AdminMonetizationTab';
import { AdminTopUpsTab } from '@/components/admin/AdminTopUpsTab';
import { AdminApplicationsTab } from '@/components/admin/AdminApplicationsTab';
import { AdminSellersTab } from '@/components/admin/AdminSellersTab';
import { AdminCatalogModerationTab } from '@/components/admin/AdminCatalogModerationTab';
import { AdminAnalyticsTab } from '@/components/admin/AdminAnalyticsTab';
import type {
  AdminApplication,
  AdminSeller,
  AdminTabId,
  ModerationListing,
  PendingTopUp,
  SystemConfigState,
  UnmatchedQueryItem,
} from '@/components/admin/types';

export const dynamic = 'force-dynamic';

const TAB_DETAILS: Record<AdminTabId, { title: string; subtitle: string }> = {
  MONETIZATION: {
    title: 'Tizim sozlamalari',
    subtitle: 'Platforma tariflari, valyuta kursi va to‘lov kartasi boshqaruvi',
  },
  TOPUPS: {
    title: 'To‘lov cheklari',
    subtitle: 'Sotuvchilar balansini to‘ldirish cheklarini tekshirish va tasdiqlash',
  },
  APPLICATIONS: {
    title: 'Sotuvchi arizalari',
    subtitle: 'Do‘kon ochish so‘rovlarini ko‘rib chiqish va shartnoma berish',
  },
  SELLERS: {
    title: 'Foydalanuvchilar va rollar',
    subtitle: 'Barcha hisoblar, rollar (Xaridor / Sotuvchi / Admin) va shartnomalar boshqaruvi',
  },
  CATALOG: {
    title: 'E’lonlar moderatsiyasi',
    subtitle: 'Avtomobil katalogiga model qo‘shish va e’lonlar nazorati',
  },
  ANALYTICS: {
    title: 'Bozor tahlili',
    subtitle: 'Xaridorlar topa olmagan qidiruvlar va talab statistikasi',
  },
  DATABASE: {
    title: 'Loyiha bazasi',
    subtitle: 'PostgreSQL jadvallari va tizim yozuvlarini tezkor ko‘rish',
  },
};

export default function SuperAdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTabId>('MONETIZATION');
  const [adminLoading, setAdminLoading] = useState(true);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);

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

  const loadAdminData = useCallback(async () => {
    setAdminLoading(true);
    setAdminLoadError(null);
    try {
      const [cfgRes, topRes, listRes, sellerRes, appRes, analyticsRes] = await Promise.all([
        fetch('/api/admin/config', { cache: 'no-store' }),
        fetch('/api/admin/topup', { cache: 'no-store' }),
        fetch('/api/admin/listings', { cache: 'no-store' }),
        fetch('/api/admin/sellers', { cache: 'no-store' }),
        fetch('/api/admin/applications', { cache: 'no-store' }),
        fetch('/api/admin/unmatched-queries', { cache: 'no-store' }).catch(() => null),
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
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setAdminLoadError(err instanceof Error ? err.message : 'Admin ma’lumotlarini yuklashda xatolik yuz berdi.');
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const pendingApplicationsCount = applications.filter((a) => a.status === 'PENDING').length;
  const activeSellersCount = sellers.filter((s) => s.role === 'SELLER').length;

  const navTabs: Array<[AdminTabId, string, React.ComponentType<{ className?: string }>, string]> = [
    ['MONETIZATION', 'SystemConfig', Settings, ''],
    ['TOPUPS', 'To‘lovlar', Receipt, pendingTopUps.length ? String(pendingTopUps.length) : ''],
    ['APPLICATIONS', 'Sotuvchi arizalari', Building2, pendingApplicationsCount ? String(pendingApplicationsCount) : String(applications.length)],
    ['SELLERS', 'Foydalanuvchilar va rollar', Users, sellers.length ? String(sellers.length) : ''],
    ['CATALOG', 'E’lonlar moderatsiyasi', Car, String(pendingListings.length)],
    ['ANALYTICS', 'Bozor tahlili', BarChart3, String(unmatchedQueries.length)],
    ['DATABASE', 'Loyiha bazasi', Database, ''],
  ];

  const activeMeta = TAB_DETAILS[activeTab];

  return (
    <div className="min-h-[calc(100vh-56px)] w-full bg-[#F5F5F7]">
      <div className="flex w-full flex-col gap-4 px-3 py-4 sm:px-5 lg:flex-row lg:items-start lg:gap-5 lg:px-6">
        {/* Left Edge Admin Sidebar */}
        <aside
          aria-label="Admin navigatsiyasi"
          className="w-full shrink-0 rounded-md border border-[var(--border)] bg-white p-2.5 lg:sticky lg:top-[72px] lg:w-[252px]"
        >
          <div className="mb-2.5 hidden border-b border-slate-100 px-2 pb-2.5 lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              AvtoPoisk
            </p>
            <h1 className="mt-0.5 text-sm font-bold text-[var(--foreground)]">
              Admin boshqaruvi
            </h1>
          </div>

          <nav aria-label="Boshqaruv bo‘limlari" className="flex gap-1 overflow-x-auto lg:flex-col">
            {navTabs.map(([tab, label, Icon, badge]) => (
              <button
                key={tab}
                type="button"
                aria-current={activeTab === tab ? 'page' : undefined}
                onClick={() => setActiveTab(tab)}
                className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-semibold transition-colors lg:w-full ${
                  activeTab === tab
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                    : 'text-[var(--foreground)] hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap lg:flex-1 lg:truncate">{label}</span>
                {badge && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      activeTab === tab
                        ? 'bg-white text-[var(--accent-hover)]'
                        : 'bg-slate-100 text-[var(--muted)]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        {/* Full-Width Main Workspace */}
        <div className="min-w-0 flex-1 space-y-4">
          {/* Compact Workspace Top Strip */}
          {activeTab !== 'DATABASE' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-white px-5 py-3.5">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[var(--foreground)]">
                  {activeMeta.title}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {activeMeta.subtitle}
                </p>
              </div>

              <button
                type="button"
                disabled={adminLoading}
                onClick={() => void loadAdminData()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded border border-[var(--border)] bg-[#F5F5F7] px-3 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border-hover)] hover:bg-slate-100 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
                <span>Yangilash</span>
              </button>
            </div>
          )}

          {adminLoadError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-white p-4 text-sm">
              <span>{adminLoadError}</span>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-semibold"
              >
                Qayta yuklash
              </button>
            </div>
          )}

          {adminLoading && activeTab !== 'DATABASE' && (
            <div role="status" className="rounded-md border border-[var(--border)] bg-white p-4 text-xs text-[var(--muted)]">
              Admin ma’lumotlari yuklanmoqda…
            </div>
          )}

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
              applications={applications}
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
          {activeTab === 'DATABASE' && <AdminDataExplorer />}
        </div>
      </div>
    </div>
  );
}
