'use client';

import { CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, Users } from 'lucide-react';
import type { AdminApplication, AdminSeller } from './types';

interface AdminSellersTableProps {
  totalSellers: number;
  sellers: AdminSeller[];
  visible: AdminSeller[];
  pendingApplicationByUserId: Map<string, AdminApplication>;
  currentUserId?: string;
  loadingRoleId: string | null;
  page: number;
  pageCount: number;
  sortAscending: boolean;
  onSort: () => void;
  onPageChange: (page: number) => void;
  onRoleChange: (seller: AdminSeller, role: AdminSeller['role']) => void;
  onEdit: (seller: AdminSeller) => void;
}

const roleLabel: Record<AdminSeller['role'], string> = { BUYER: 'Xaridor', SELLER: 'Sotuvchi', ADMIN: 'Admin' };
const roleClass: Record<AdminSeller['role'], string> = {
  BUYER: 'bg-slate-100 text-slate-700', SELLER: 'bg-primary-soft text-primary', ADMIN: 'bg-amber-50 text-amber-800',
};

export function AdminSellersTable(props: AdminSellersTableProps) {
  const { totalSellers, sellers, visible, pendingApplicationByUserId, currentUserId, loadingRoleId, page, pageCount, sortAscending, onSort, onPageChange, onRoleChange, onEdit } = props;
  return (
    <>
      <div className="overflow-x-auto border-y border-[var(--border)]">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs font-semibold text-[var(--muted)]"><tr>
            <th className="px-3 py-3"><button type="button" onClick={onSort}>Foydalanuvchi {sortAscending ? '↑' : '↓'}</button></th>
            <th className="px-3 py-3">Shartnoma</th><th className="px-3 py-3">Aloqa va hudud</th><th className="px-3 py-3">Telegram</th><th className="px-3 py-3">E’lonlar va balans</th><th className="px-3 py-3 text-right">Rol</th>
          </tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {visible.map((seller) => <AdminSellerRow key={seller.id} seller={seller} pendingApplication={pendingApplicationByUserId.get(seller.id)} isSelf={seller.id === currentUserId} loading={loadingRoleId === seller.id} onRoleChange={onRoleChange} onEdit={onEdit} />)}
          </tbody>
        </table>
        {!visible.length && <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-[var(--muted)]"><Users aria-hidden="true" className="size-6" /><p>{totalSellers ? 'Qidiruv yoki filtr bo‘yicha foydalanuvchi topilmadi.' : 'Foydalanuvchilar mavjud emas.'}</p></div>}
      </div>
      <div className="flex items-center justify-between py-3 text-sm text-[var(--muted)]">
        <span>{sellers.length ? `${(page - 1) * 25 + 1}–${Math.min(page * 25, sellers.length)} / ${sellers.length}` : '0 ta foydalanuvchi'}</span>
        <div className="flex gap-2"><button type="button" aria-label="Oldingi sahifa" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button><button type="button" aria-label="Keyingi sahifa" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button></div>
      </div>
    </>
  );
}

function AdminSellerRow({ seller, pendingApplication, isSelf, loading, onRoleChange, onEdit }: { seller: AdminSeller; pendingApplication?: AdminApplication; isSelf: boolean; loading: boolean; onRoleChange: (seller: AdminSeller, role: AdminSeller['role']) => void; onEdit: (seller: AdminSeller) => void }) {
  return (
    <tr className="align-top hover:bg-slate-50">
      <td className="px-3 py-4"><p className="font-medium">{seller.name || 'Ism ko‘rsatilmagan'}{isSelf && <span className="ml-2 text-xs text-[var(--muted)]">Siz</span>}</p><p className="mt-1 text-xs text-[var(--muted)]">{seller.email || seller.phone || '—'}</p>{pendingApplication && <p className="mt-1 text-xs text-amber-800">Ariza: {pendingApplication.storeName}</p>}</td>
      <td className="px-3 py-4 text-sm">{seller.contractNumber || '—'}</td>
      <td className="px-3 py-4"><p>{seller.phone || '—'}</p><p className="mt-1 text-xs text-[var(--muted)]">{seller.region || '—'}</p></td>
      <td className="px-3 py-4 text-sm">{seller.telegramId ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 aria-hidden="true" className="size-3.5" />{seller.telegramUsername || 'Ulangan'}</span> : seller.telegramUsername ? <span className="inline-flex items-center gap-1 text-amber-700"><RefreshCw aria-hidden="true" className="size-3.5" />@{seller.telegramUsername}</span> : 'Ulanmagan'}</td>
      <td className="px-3 py-4"><p>{seller._count?.listings || 0} ta e’lon</p><p className="mt-1 text-xs tabular-nums text-[var(--muted)]">{seller.walletBalance.toLocaleString('uz-UZ')} so‘m</p></td>
      <td className="px-3 py-4 text-right"><div className="inline-flex items-center gap-2"><button type="button" onClick={() => onEdit(seller)} className="min-h-10 rounded-md border border-[var(--border)] px-3 text-xs font-medium hover:bg-slate-50">Tahrirlash</button><span className={`rounded px-2 py-1 text-xs font-medium ${roleClass[seller.role]}`}>{roleLabel[seller.role]}</span><select aria-label={`${seller.name || seller.email || 'Foydalanuvchi'} roli`} disabled={loading || isSelf} value={seller.role} onChange={(event) => onRoleChange(seller, event.target.value as AdminSeller['role'])} className="min-h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm disabled:opacity-50"><option value="BUYER">Xaridor</option><option value="SELLER">Sotuvchi</option><option value="ADMIN">Admin</option></select></div></td>
    </tr>
  );
}
