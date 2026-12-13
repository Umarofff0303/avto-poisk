'use client';

import { useEffect, useState } from 'react';

export interface SellerDashboardListing {
  id: string;
  title: string;
  oemNumber?: string | null;
  status: string;
  priceUzs: number;
  priceUsd: number;
  currency: 'UZS' | 'USD';
}

export interface SellerCustomerRequest {
  id: string;
  partName: string;
  carBrand: string;
  carModel: string;
  year?: number | null;
  region?: string | null;
  offersCount: number;
  createdAt: string;
}

interface ListingResponse {
  listings: SellerDashboardListing[];
  total: number;
}

interface RequestResponse {
  requests: SellerCustomerRequest[];
  total: number;
}

interface BillingResponse {
  walletBalance: number;
  freeQuotaUsed: number;
  freeListingLimit: number;
}

export interface SellerDashboardData {
  active: number;
  drafts: number;
  listings: SellerDashboardListing[];
  requests: SellerCustomerRequest[];
  requestTotal: number;
  walletBalance: number;
  freeQuotaUsed: number;
  freeListingLimit: number;
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  const data: unknown = await response.json();
  if (!response.ok) {
    const message = typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
      ? data.message
      : 'Ma’lumotlarni yuklab bo‘lmadi.';
    throw new Error(message);
  }
  return data as T;
}

export function useSellerDashboard() {
  const [data, setData] = useState<SellerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      getJson<ListingResponse>('/api/seller/listings?status=ACTIVE&page=1', controller.signal),
      getJson<ListingResponse>('/api/seller/listings?status=DRAFT&page=1', controller.signal),
      getJson<ListingResponse>('/api/seller/listings?status=all&page=1', controller.signal),
      getJson<BillingResponse>('/api/seller/billing-status', controller.signal),
      getJson<RequestResponse>('/api/requests?limit=5&offset=0', controller.signal),
    ]).then(([active, drafts, allListings, billing, requests]) => {
      if (controller.signal.aborted) return;
      setData({
        active: active.total,
        drafts: drafts.total,
        listings: allListings.listings.slice(0, 5),
        requests: requests.requests,
        requestTotal: requests.total,
        walletBalance: billing.walletBalance,
        freeQuotaUsed: billing.freeQuotaUsed,
        freeListingLimit: billing.freeListingLimit,
      });
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Ma’lumotlarni yuklab bo‘lmadi.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [retry]);

  return { data, loading, error, retry: () => setRetry((value) => value + 1) };
}
