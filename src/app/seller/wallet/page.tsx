'use client';

import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, ListFilter, ReceiptText, RefreshCw, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useWallet, amountText, tariff } from '@/components/seller/useWallet';
import { WalletTopUp } from '@/components/seller/WalletTopUp';

const titles: Record<string, string> = {
  TOP_UP: 'Hamyonni to‘ldirish', LISTING_FEE: 'E’lon haqi', REFUND: 'Pul qaytarildi', ADMIN_ADJUSTMENT: 'Balans tuzatildi',
};
const statuses = { APPROVED: 'Tasdiqlangan', COMPLETED: 'Bajarilgan', PENDING: 'Kutilmoqda', REJECTED: 'Rad etilgan' };
const date = new Intl.DateTimeFormat('en-GB', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', timeZone:'Asia/Tashkent' });

export default function SellerWalletPage() {
  const wallet = useWallet();
  const {data, loadError, loadWallet} = wallet;
  if (loadError) return <div role="alert" className="grid justify-items-start gap-4">{loadError}<Button onClick={loadWallet}>Qayta urinish</Button></div>;
  if (!data) return <p role="status">Hamyon yuklanmoqda…</p>;
  const remaining = Math.max(0, data.freeListingLimit - data.freeQuotaUsed);
  const free = data.chargeMode === 'FREE';
  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">Hamyon va to‘lovlar</h1>
      <Button variant="secondary" aria-label="Yangilash" onClick={loadWallet}><RefreshCw size={16}/><span className="hidden sm:inline">Yangilash</span></Button>
    </div>
    <section className="grid gap-4 md:grid-cols-2">
      <div className="grid justify-items-start gap-4 rounded-xl border border-[var(--border)] p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-medium text-slate-600"><Wallet size={18}/>Hamyon balansi</h2>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{amountText(data.walletBalance)} <span className="text-lg font-medium text-slate-500">so‘m</span></p>
        <WalletTopUp wallet={wallet}/>
      </div>
      <div className="grid content-between gap-4 rounded-xl border border-[var(--border)] p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-medium text-slate-600"><CircleDollarSign size={18}/>E’lon tarifi</h2>
        <div><p className="text-2xl font-semibold tracking-tight">{free ? 'Bepul' : remaining + ' ta bepul e’lon qoldi'}</p>
          {!free && data.freeListingLimit > 0 && <progress aria-label="Ishlatilgan e’lonlar" className="mt-3 h-2 w-full accent-blue-600" max={data.freeListingLimit} value={Math.min(data.freeQuotaUsed,data.freeListingLimit)} />}
        </div>
        <p className="text-sm text-slate-600">{remaining && !free ? 'Limitdan keyin · ' : ''}{tariff(data)}</p>
      </div>
    </section>
    <WalletHistory wallet={wallet}/>
  </div>;
}

function WalletHistory({ wallet }: { wallet: ReturnType<typeof useWallet> }) {
  return <section className="overflow-hidden rounded-xl border border-[var(--border)]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4 sm:px-6">
      <div><h2 className="text-base font-semibold">Tranzaksiyalar tarixi</h2><p className="mt-1 text-xs text-slate-500">Oxirgi 20 ta amal</p></div>
      <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-3"><ListFilter size={16}/>
        <select aria-label="Holat bo‘yicha filtrlash" value={wallet.filter} onChange={e=>wallet.setFilter(e.target.value)} className="h-11 bg-white text-sm">
          <option value="ALL">Barcha holatlar</option><option value="APPROVED">Bajarilgan</option><option value="PENDING">Kutilmoqda</option><option value="REJECTED">Rad etilgan</option>
        </select>
      </label>
    </div>
    {wallet.rows.length ? <ul className="divide-y divide-slate-100">{wallet.rows.map(row => {
      const fee = row.type === 'LISTING_FEE';
      const done = row.status === 'APPROVED' || row.status === 'COMPLETED';
      const Icon = fee ? ArrowUpRight : row.type === 'ADMIN_ADJUSTMENT' ? ReceiptText : ArrowDownLeft;
      return <li key={row.id} className="grid grid-cols-2 items-center gap-3 p-4 sm:grid-cols-4 sm:px-6">
        <span className="flex items-center gap-2 font-medium"><Icon className="hidden shrink-0 sm:block" size={17}/>{titles[row.type] ?? row.type}</span>
        <time className="text-right text-xs text-slate-500 sm:text-left" dateTime={row.createdAt}>{date.format(new Date(row.createdAt))}</time>
        <strong className="tabular-nums sm:text-right">{done && row.type !== 'ADMIN_ADJUSTMENT' ? fee ? '−' : '+' : ''}{amountText(Math.abs(row.amount))} so‘m</strong>
        <span className={`justify-self-end rounded-full px-3 py-1 text-xs font-medium ${done ? 'bg-emerald-50 text-emerald-800' : row.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}`}>{statuses[row.status] ?? row.status}</span>
        {row.adminNotes && (row.type === 'ADMIN_ADJUSTMENT' || row.status === 'REJECTED') && <p className="col-span-full break-words text-xs text-slate-600">{row.adminNotes}</p>}
      </li>;
    })}</ul> : <div className="grid justify-items-center gap-3 px-4 py-14 text-slate-500">
      <ReceiptText size={28} strokeWidth={1.5}/><p>{wallet.filter === 'ALL' ? 'Hozircha tranzaksiyalar yo‘q' : 'Bu holatda tranzaksiya topilmadi'}</p>
    </div>}
  </section>;
}
