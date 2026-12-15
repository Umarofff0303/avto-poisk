'use client';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AdminSellerCreateDialog } from './AdminSellerCreateDialog';
import { AdminSellersTable } from './AdminSellersTable';
import { AdminSellersToolbar } from './AdminSellersToolbar';
import { AdminUserEditDialog } from './AdminUserEditDialog';
import { useAdminSellerActions } from './useAdminSellerActions';
import { useAdminSellersData } from './useAdminSellersData';
import type { AdminApplication, AdminSeller } from './types';
import { useState } from 'react';

interface AdminSellersTabProps {
  sellers: AdminSeller[];
  applications?: AdminApplication[];
  pendingApplicationsCount: number;
  onOpenApplications: () => void;
  onReload: () => Promise<void>;
  initialRoleFilter?: 'ALL' | 'SELLER' | 'BUYER' | 'ADMIN';
}

const roleLabel: Record<AdminSeller['role'], string> = { BUYER: 'Xaridor', SELLER: 'Sotuvchi', ADMIN: 'Admin' };

export function AdminSellersTab({ sellers, applications = [], pendingApplicationsCount, onOpenApplications, onReload, initialRoleFilter = 'ALL' }: AdminSellersTabProps) {
  const [editingUser, setEditingUser] = useState<AdminSeller | null>(null);
  const data = useAdminSellersData(sellers, applications, initialRoleFilter);
  const actions = useAdminSellerActions(sellers.length, onReload);

  return (
    <section className="space-y-4">
      <AdminSellersToolbar pendingApplications={pendingApplicationsCount} roleFilter={data.roleFilter}
        onRoleFilterChange={(role) => { data.setRoleFilter(role); data.setPage(1); }} roleCounts={data.roleCounts}
        search={data.search} onSearchChange={(search) => { data.setSearch(search); data.setPage(1); }}
        onOpenApplications={onOpenApplications} onCreate={() => actions.setCreateOpen(true)} />
      {actions.success && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{actions.success}</p>}
      {actions.error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{actions.error}</p>}
      <AdminSellersTable totalSellers={sellers.length} sellers={data.sorted} visible={data.visible} pendingApplicationByUserId={data.pendingApplicationByUserId}
        currentUserId={actions.currentUserId} loadingRoleId={actions.loadingRoleId} page={data.page} pageCount={data.pageCount}
        sortAscending={data.sortAscending} onSort={() => data.setSortAscending((value) => !value)} onPageChange={data.setPage} onRoleChange={actions.requestRoleChange} onEdit={setEditingUser} />
      {editingUser && <AdminUserEditDialog user={editingUser} onClose={() => setEditingUser(null)} onSaved={() => { setEditingUser(null); void onReload(); }} />}
      {actions.createOpen && <AdminSellerCreateDialog draft={actions.draft} setDraft={actions.setDraft} saving={actions.saving}
        onClose={() => actions.setCreateOpen(false)} onSubmit={(event) => void actions.createSeller(event)} />}
      <ConfirmDialog open={Boolean(actions.confirmRoleChange)} title="Foydalanuvchi rolini o‘zgartirish"
        description={actions.confirmRoleChange ? `${actions.confirmRoleChange.user.name || actions.confirmRoleChange.user.email || 'Foydalanuvchi'} rolini «${roleLabel[actions.confirmRoleChange.nextRole]}» ga o‘zgartirasizmi?` : undefined}
        confirmLabel="Ha, o‘zgartirish" tone={actions.confirmRoleChange?.nextRole === 'ADMIN' ? 'primary' : 'danger'}
        busy={Boolean(actions.confirmRoleChange && actions.loadingRoleId === actions.confirmRoleChange.user.id)}
        onCancel={() => actions.setConfirmRoleChange(null)} onConfirm={() => { if (actions.confirmRoleChange) void actions.updateRole(actions.confirmRoleChange.user.id, actions.confirmRoleChange.nextRole); }} />
    </section>
  );
}
