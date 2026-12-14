'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import type { AdminSeller } from './types';

export interface AdminSellerDraft {
  name: string;
  phone: string;
  contractNumber: string;
  telegramUsername: string;
  region: string;
  specializationBrands: string;
  walletBalance: number;
}

const blankSeller = (contractNumber = 'SH-2026/01'): AdminSellerDraft => ({
  name: '', phone: '+998', contractNumber, telegramUsername: '', region: 'Toshkent shahar',
  specializationBrands: 'Chevrolet, Daewoo', walletBalance: 0,
});

export function useAdminSellerActions(sellerCount: number, onReload: () => Promise<void>) {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;
  const [createOpen, setCreateOpen] = useState(false);
  const [loadingRoleId, setLoadingRoleId] = useState<string | null>(null);
  const [confirmRoleChange, setConfirmRoleChange] = useState<{ user: AdminSeller; nextRole: AdminSeller['role'] } | null>(null);
  const [draft, setDraft] = useState<AdminSellerDraft>(() => blankSeller());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const createSeller = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true); setError(null); setSuccess(null);
    try {
      const response = await fetch('/api/admin/sellers', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, specializationBrands: draft.specializationBrands.split(',').map((brand) => brand.trim()).filter(Boolean), walletBalance: Number(draft.walletBalance) || 0 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Sotuvchini saqlab bo‘lmadi.');
      setSuccess(data.message || 'Sotuvchi saqlandi.');
      toast.success(data.message || 'Sotuvchi saqlandi.');
      setCreateOpen(false);
      setDraft(blankSeller(`SH-2026/0${sellerCount + 2}`));
      await onReload();
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Sotuvchini saqlab bo‘lmadi.';
      setError(message); toast.error(message);
    } finally { setSaving(false); }
  };

  const updateRole = async (userId: string, role: AdminSeller['role']) => {
    setLoadingRoleId(userId);
    try {
      const response = await fetch('/api/admin/sellers', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, role }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Rolni yangilab bo‘lmadi.');
      toast.success(`Rol «${roleLabel(role)}» ga o‘zgartirildi.`);
      setConfirmRoleChange(null);
      await onReload();
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Rolni yangilab bo‘lmadi.'); }
    finally { setLoadingRoleId(null); }
  };

  const requestRoleChange = (user: AdminSeller, nextRole: AdminSeller['role']) => {
    if (user.role === nextRole) return;
    if (nextRole === 'ADMIN' || user.role === 'ADMIN') setConfirmRoleChange({ user, nextRole });
    else void updateRole(user.id, nextRole);
  };

  return { currentUserId, createOpen, setCreateOpen, loadingRoleId, confirmRoleChange, setConfirmRoleChange,
    draft, setDraft, saving, error, success, createSeller, updateRole, requestRoleChange };
}

const roleLabel = (role: AdminSeller['role']) => ({ BUYER: 'Xaridor', SELLER: 'Sotuvchi', ADMIN: 'Admin' })[role];
