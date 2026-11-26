'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Database, RefreshCw } from 'lucide-react';

const TABLES = [
  { id: 'users', label: 'Foydalanuvchilar' },
  { id: 'listings', label: 'E’lonlar' },
  { id: 'requests', label: 'Detal so‘rovlari' },
  { id: 'offers', label: 'Narx takliflari' },
  { id: 'sellerApplications', label: 'Sotuvchi arizalari' },
  { id: 'topUps', label: 'Hamyon to‘ldirishlar' },
  { id: 'walletTransactions', label: 'Hamyon amaliyotlari' },
  { id: 'brands', label: 'Avtomobil brendlari' },
  { id: 'catalog', label: 'Avtomobil modellari' },
  { id: 'reviews', label: 'Sharhlar' },
  { id: 'systemConfig', label: 'Tizim sozlamalari' },
] as const;

type TableId = (typeof TABLES)[number]['id'];
type DataItem = Record<string, unknown>;
const COLUMN_LABELS: Record<string, string> = {
  id: 'ID', name: 'Ism', email: 'Email', role: 'Rol', phone: 'Telefon', region: 'Hudud', storeName: 'Do‘kon', contractNumber: 'Shartnoma',
  specializationBrands: 'Brendlar', walletBalance: 'Balans (UZS)', freeQuotaUsed: 'Bepul e’lon', isVerified: 'Tekshirilgan', createdAt: 'Yaratilgan',
  title: 'E’lon', oemNumber: 'OEM', category: 'Toifa', condition: 'Holat', priceUzs: 'Narx (UZS)', priceUsd: 'Narx (USD)', status: 'Holat', delivery: 'Yetkazish', seller: 'Sotuvchi', compatibleCars: 'Mos modellar',
  buyer: 'Xaridor', buyerPhone: 'Telefon', partName: 'Detal', car: 'Avtomobil', year: 'Yil', vinCode: 'VIN', description: 'Tavsif', offers: 'Takliflar',
  requestId: 'So‘rov ID', requestStatus: 'So‘rov holati', comment: 'Izoh', deliveryDays: 'Yetkazish kuni', isAccepted: 'Qabul qilindi',
  applicant: 'Ariza beruvchi', innOrTaxId: 'STIR', address: 'Manzil', brands: 'Brendlar', notes: 'Izoh', rejectionReason: 'Rad etish sababi', accountRole: 'Akkaunt roli', reviewedAt: 'Ko‘rilgan',
  amountUzs: 'Miqdor (UZS)', receiptImage: 'Chek manzili', transactionRef: 'To‘lov raqami', adminNotes: 'Admin izohi', user: 'Foydalanuvchi', type: 'Turi', balanceAfterUzs: 'Keyingi balans', topUpRequestId: 'To‘ldirish ID', referenceId: 'Bog‘liq ID',
  brand: 'Brend', brandSlug: 'Brend slug', model: 'Model', slug: 'Slug', modelCount: 'Model soni', years: 'Yillar', vinPrefixes: 'VIN prefikslari', rating: 'Baho',
  freeListingLimit: 'Bepul e’lon limiti', chargeMode: 'To‘lov tartibi', fixedFeeAmount: 'E’lon haqi (UZS)', percentageRate: 'Foiz', usdToUzsRate: 'USD kursi', rateUpdatedAt: 'Kurs yangilangan', manualOverride: 'Qo‘lda kiritilgan', adminCardNumber: 'To‘lov kartasi', adminCardName: 'Karta egasi', supportTelegram: 'Yordam Telegram', updatedAt: 'Yangilangan',
};

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Ha' : 'Yo‘q';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value).toLocaleString('uz-UZ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function AdminDataExplorer() {
  const [table, setTable] = useState<TableId>('users');
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<DataItem[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [summaryResponse, dataResponse] = await Promise.all([
          fetch('/api/admin/data?table=overview', { signal: controller.signal, cache: 'no-store' }),
          fetch(`/api/admin/data?table=${table}&page=${page}&pageSize=25`, { signal: controller.signal, cache: 'no-store' }),
        ]);
        if (!summaryResponse.ok || !dataResponse.ok) throw new Error('Baza ma’lumotlarini yuklab bo‘lmadi. Admin sessiyasini tekshiring.');
        const [summary, result] = await Promise.all([summaryResponse.json(), dataResponse.json()]);
        if (controller.signal.aborted) return;
        setTotals(summary.totals || {});
        setItems(Array.isArray(result.items) ? result.items : []);
        setTotal(result.total || 0);
        setPageCount(result.pageCount || 1);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Baza ma’lumotlarini yuklashda xatolik.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [table, page, retry]);

  const columns = items[0] ? Object.keys(items[0]) : [];
  const currentLabel = TABLES.find(item => item.id === table)?.label;

  return <section className="space-y-4">
    <div className="flex items-start gap-3 rounded border border-[var(--border)] bg-white p-4">
      <Database className="mt-0.5 shrink-0 text-[var(--accent)]" size={20} />
      <div><h2 className="text-base font-bold">Loyiha bazasi</h2><p className="mt-1 text-xs leading-5 text-slate-500">PostgreSQL’dagi loyiha ma’lumotlari. Login tokenlari va OTP maxfiy qiymatlari bu oynada ko‘rsatilmaydi.</p></div>
    </div>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
      {TABLES.map(item => <button key={item.id} type="button" onClick={() => { setTable(item.id); setPage(1); }} aria-pressed={table === item.id}
        className={`flex min-h-16 items-center justify-between gap-2 rounded border px-3 py-2 text-left text-xs font-semibold ${table === item.id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-hover)]' : 'border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-hover)]'}`}>
        <span>{item.label}</span><span className="font-mono tabular-nums text-slate-500">{totals[item.id] ?? (item.id === 'catalog' ? totals.models : undefined) ?? '—'}</span>
      </button>)}
    </div>

    <div className="overflow-hidden rounded border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div><h3 className="text-sm font-bold">{currentLabel}</h3><p className="mt-1 text-xs text-slate-500">Jami: {total.toLocaleString('uz-UZ')} ta yozuv</p></div>
        <button type="button" onClick={() => setRetry(value => value + 1)} className="inline-flex h-9 items-center gap-2 rounded border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-50"><RefreshCw size={14} />Yangilash</button>
      </div>
      {error ? <div role="alert" className="m-4 rounded border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>
        : loading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Baza yozuvlari yuklanmoqda…</p>
          : items.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">Bu bo‘limda hozircha yozuv yo‘q.</p>
            : <div className="max-h-[70vh] overflow-auto">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr>{columns.map(key => <th key={key} className="whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-semibold">{COLUMN_LABELS[key] || key}</th>)}</tr></thead>
                <tbody>{items.map((item, index) => <tr key={String(item.id ?? index)} className="align-top odd:bg-white even:bg-slate-50/60">{columns.map(key => <td key={key} title={displayValue(item[key])} className="max-w-72 border-b border-slate-100 px-3 py-2.5 text-slate-700"><span className={key === 'id' ? 'block max-w-36 truncate font-mono text-[10px]' : /^(price|amount|balance)/i.test(key) ? 'block max-w-72 whitespace-pre-wrap break-words font-mono tabular-nums' : 'block max-w-72 whitespace-pre-wrap break-words'}>{displayValue(item[key])}</span></td>)}</tr>)}</tbody>
              </table>
            </div>}
      <div className="flex items-center justify-between border-t border-slate-200 p-3 text-xs text-slate-600">
        <span>{page} / {pageCount}-sahifa</span>
        <div className="flex gap-2"><button type="button" aria-label="Oldingi sahifa" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)} className="grid h-9 w-9 place-items-center rounded border border-slate-200 disabled:opacity-40"><ChevronLeft size={16} /></button><button type="button" aria-label="Keyingi sahifa" disabled={page >= pageCount || loading} onClick={() => setPage(value => value + 1)} className="grid h-9 w-9 place-items-center rounded border border-slate-200 disabled:opacity-40"><ChevronRight size={16} /></button></div>
      </div>
    </div>
  </section>;
}
