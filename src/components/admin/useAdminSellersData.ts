'use client';

import { useMemo, useState } from 'react';
import type { AdminApplication, AdminSeller } from './types';

type RoleFilter = 'ALL' | AdminSeller['role'];

export function useAdminSellersData(sellers: AdminSeller[], applications: AdminApplication[], initialRoleFilter: RoleFilter) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(initialRoleFilter);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortAscending, setSortAscending] = useState(true);
  const pendingApplicationByUserId = useMemo(() => {
    const map = new Map<string, AdminApplication>();
    applications.filter((application) => application.status === 'PENDING').forEach((application) => {
      if (!map.has(application.userId)) map.set(application.userId, application);
    });
    return map;
  }, [applications]);
  const roleCounts = useMemo(() => ({
    ALL: sellers.length,
    SELLER: sellers.filter((seller) => seller.role === 'SELLER').length,
    BUYER: sellers.filter((seller) => seller.role === 'BUYER').length,
    ADMIN: sellers.filter((seller) => seller.role === 'ADMIN').length,
  }), [sellers]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('uz');
    return sellers.filter((seller) => {
      if (roleFilter !== 'ALL' && seller.role !== roleFilter) return false;
      if (!query) return true;
      return [seller.name, seller.email, seller.phone, seller.contractNumber, seller.telegramUsername, seller.region]
        .some((value) => value?.toLocaleLowerCase('uz').includes(query));
    });
  }, [sellers, roleFilter, search]);
  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    const left = (a.name || a.email || '').toLocaleLowerCase('uz');
    const right = (b.name || b.email || '').toLocaleLowerCase('uz');
    return left.localeCompare(right, 'uz') * (sortAscending ? 1 : -1);
  }), [filtered, sortAscending]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / 25));
  const visible = sorted.slice((page - 1) * 25, page * 25);

  return { roleFilter, setRoleFilter, search, setSearch, page, setPage, sortAscending, setSortAscending,
    pendingApplicationByUserId, roleCounts, filtered, sorted, pageCount, visible };
}
