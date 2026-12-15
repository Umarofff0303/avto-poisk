'use client';
import { useEffect, useState } from 'react';
import type { SellerListing } from './useInventoryRow';
export function useSellerInventory() {
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [missingImage, setMissingImage] = useState(false);
  const [status, setStatus] = useState('all');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setMissingImage(params.get('missingImage') === '1');
    const value = params.get('status');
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
    if (missingImage) params.set('missingImage', '1');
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
  }, [debounced, status, page, retry, missingImage]);


  function refreshRows() {
    if (listings.length === 1 && page > 1) setPage(page - 1);
    else setRetry(value => value + 1);
  }

  function updateRow(updated: SellerListing) {
    if (status !== 'all' && updated.status !== status) return refreshRows();
    setListings(previous => previous.map(item => item.id === updated.id ? updated : item));
  }

  return { missingImage, setMissingImage, listings, updateRow, refreshRows, total, query, setQuery, status, setStatus, page, setPage, loading, error, accessStatus, setRetry };
}
