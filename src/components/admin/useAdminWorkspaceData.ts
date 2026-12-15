'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  AdminApplication,
  AdminOverviewData,
  AdminSeller,
  ModerationListing,
  PendingTopUp,
  SystemConfigState,
  UnmatchedQueryItem,
} from './types';

const EMPTY_CONFIG: SystemConfigState = {
  chargeMode: 'FREE',
  freeListingLimit: 20,
  fixedFeeAmount: 5000,
  percentageRate: 2,
  usdToUzsRate: 12800,
  manualOverride: false,
  adminCardNumber: '',
  adminCardName: '',
};

export function useAdminWorkspaceData(enabled = true) {
  const [loading, setLoading] = useState(true);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [config, setConfig] = useState<SystemConfigState>(EMPTY_CONFIG);
  const [savedConfig, setSavedConfig] = useState<SystemConfigState>(EMPTY_CONFIG);
  const [pendingTopUps, setPendingTopUps] = useState<PendingTopUp[]>([]);
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [pendingListings, setPendingListings] = useState<ModerationListing[]>([]);
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [unmatchedQueries, setUnmatchedQueries] = useState<UnmatchedQueryItem[]>([]);
  const [totalUnmatchedCount, setTotalUnmatchedCount] = useState(0);
  const [uniqueQueriesCount, setUniqueQueriesCount] = useState(0);
  const [analyticsAvailable, setAnalyticsAvailable] = useState(false);
  const [fitmentCount, setFitmentCount] = useState<number | null>(null);

  const reloadAccounts = useCallback(async () => {
    const [users, metrics] = await Promise.allSettled(['/api/admin/sellers', '/api/admin/overview'].map(async path => {
      const response = await fetch(path, { cache: 'no-store' });
      if (!response.ok) throw new Error('Ma’lumotlar yangilanmadi.');
      return response.json();
    }));
    if (users.status === 'fulfilled') setSellers(users.value);
    if (metrics.status === 'fulfilled') setOverview(metrics.value);
    setErrors(previous => ({
      ...previous,
      sellers: users.status === 'rejected' ? 'Hisoblarni qayta yuklang.' : '',
      overview: metrics.status === 'rejected' ? 'Ko‘rsatkichlarni qayta yuklang.' : '',
    }));
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setErrors({});
    setAnalyticsAvailable(false);
    try {
      const endpoints = [
        ['overview', '/api/admin/overview', 'Umumiy ko‘rsatkichlarni yuklab bo‘lmadi.'],
        ['config', '/api/admin/config', 'Sozlamalarni yuklab bo‘lmadi.'],
        ['topup', '/api/admin/topup', 'To‘lov ma’lumotlarini yuklab bo‘lmadi.'],
        ['listings', '/api/admin/listings', 'E’lonlarni yuklab bo‘lmadi.'],
        ['sellers', '/api/admin/sellers', 'Foydalanuvchilarni yuklab bo‘lmadi.'],
        ['applications', '/api/admin/applications', 'Arizalarni yuklab bo‘lmadi.'],
        ['analytics', '/api/admin/unmatched-queries', 'Qidiruv tahlilini yuklab bo‘lmadi.'],
        ['fitments', '/api/admin/fitments', 'Moderatsiya navbatini yuklab bo‘lmadi.'],
      ] as const;
      const results = await Promise.allSettled(endpoints.map(async ([, path]) => {
        const response = await fetch(path, { cache: 'no-store' });
        if (!response.ok) throw new Error('request-failed');
        return response.json();
      }));
      const [overviewResult, configResult, topUpResult, listingResult, sellerResult, applicationResult, analyticsResult, fitmentResult] = results;
      if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value as AdminOverviewData);
      else setOverview(null);
      setConfigLoaded(configResult.status === 'fulfilled');
      if (configResult.status === 'fulfilled') {
        setConfig(configResult.value as SystemConfigState);
        setSavedConfig(configResult.value as SystemConfigState);
      }
      if (topUpResult.status === 'fulfilled') setPendingTopUps(topUpResult.value.pendingTopUps || []);
      if (listingResult.status === 'fulfilled') setPendingListings(listingResult.value.listings || []);
      if (sellerResult.status === 'fulfilled') setSellers(Array.isArray(sellerResult.value) ? sellerResult.value : []);
      if (applicationResult.status === 'fulfilled') setApplications(applicationResult.value.applications || []);
      if (analyticsResult.status === 'fulfilled') {
        const analyticsData = analyticsResult.value;
        setAnalyticsAvailable(analyticsData.available === true);
        setUnmatchedQueries(analyticsData.topQueries || []);
        setTotalUnmatchedCount(analyticsData.totalUnmatchedCount || 0);
        setUniqueQueriesCount(analyticsData.uniqueQueriesCount || 0);
      }
      if (fitmentResult.status === 'fulfilled') setFitmentCount(Array.isArray(fitmentResult.value.items) ? fitmentResult.value.items.length : 0);
      const nextErrors = Object.fromEntries(results.flatMap((result, index) => result.status === 'rejected' ? [[endpoints[index][0], endpoints[index][2]]] : []));
      setErrors(nextErrors);
      setLastUpdatedAt(new Date());
    } catch (failure) {
      console.error('Failed to load admin data:', failure);
      setErrors({ overview: 'Boshqaruv ma’lumotlarini yuklab bo‘lmadi.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (enabled) void reload(); }, [enabled, reload]);

  return {
    loading, configLoaded, errors, lastUpdatedAt, overview, config, setConfig, savedConfig, setSavedConfig,
    pendingTopUps, setPendingTopUps, sellers, pendingListings, applications,
    unmatchedQueries, totalUnmatchedCount, uniqueQueriesCount, analyticsAvailable, fitmentCount, reload, reloadAccounts,
  };
}
