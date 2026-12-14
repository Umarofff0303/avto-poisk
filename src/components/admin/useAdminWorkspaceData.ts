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

export function useAdminWorkspaceData() {
  const [loading, setLoading] = useState(true);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAnalyticsAvailable(false);
    try {
      const endpoints = ['overview', 'config', 'topup', 'listings', 'sellers', 'applications', 'unmatched-queries'];
      const results = await Promise.allSettled(endpoints.map(async endpoint => {
        const response = await fetch(`/api/admin/${endpoint}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`${endpoint}: ${response.status}`);
        return response.json();
      }));
      const [overviewResult, configResult, topUpResult, listingResult, sellerResult, applicationResult, analyticsResult] = results;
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
      const failures = results.flatMap((result, index) => result.status === 'rejected' ? [endpoints[index]] : []);
      if (failures.length) setError(`Yuklanmagan bo‘limlar: ${failures.join(', ')}. Qayta urinib ko‘ring.`);
    } catch (failure) {
      console.error('Failed to load admin data:', failure);
      setError(failure instanceof Error ? failure.message : 'Admin ma’lumotlarini yuklashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  return {
    loading, configLoaded, error, overview, config, setConfig, savedConfig, setSavedConfig,
    pendingTopUps, setPendingTopUps, sellers, pendingListings, applications,
    unmatchedQueries, totalUnmatchedCount, uniqueQueriesCount, analyticsAvailable, reload,
  };
}
