'use client';
import { useEffect, useState } from 'react';
import type { SellerListing } from './useInventoryRow';
export function useSellerInventory() {
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('all');
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('status');
    if (value && ['ACTIVE', 'DRAFT', 'SOLD'].includes(value)) setStatus(value);
  }, []);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessStatus, setAccessStatus] = useState(200);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (query === debounced) return;
    const timer = setTimeout(() => {
      setDebounced(query);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, debounced]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ q: debounced, status, page: String(page) });
    fetch(`/api/seller/listings?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        setAccessStatus(response.status);
        if (!response.ok) throw new Error(data.message || data.error || 'E’lonlar yuklanmadi.');
        if (!controller.signal.aborted) {
          setListings(data.listings);
          setTotal(data.total);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(failure instanceof Error ? failure.message : 'Xatolik yuz berdi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debounced, status, page, retry]);


 return { listings, setListings, total, query, setQuery, status, setStatus, page, setPage, loading, error, accessStatus, setRetry };
}
