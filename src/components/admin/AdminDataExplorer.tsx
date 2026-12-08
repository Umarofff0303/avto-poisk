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
  { id: 'brands', label: 'Avto brendlari' },
  { id: 'catalog', label: 'Avto modellari' },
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
  const currentLabel = TABLES.find((item) => item.id === table)?.label;

  return (
    <section className="overflow-hidden rounded-md border border-[var(--border)] bg-white">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded bg-[var(--accent-soft)] text-[var(--accent-hover)]">
            <Database size={18} aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[var(--foreground)]">Loyiha bazasi</h2>
              <span className="rounded bg-[#F5F5F7] px-2 py-0.5 text-[11px] font-semibold text-[var(--foreground)]">
                {currentLabel}
              </span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                {total.toLocaleString('uz-UZ')} ta yozuv
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              PostgreSQL jadvallari. Login tokenlari va maxfiy qiymatlar ko‘rsatilmaydi.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRetry((value) => value + 1)}
          className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--border)] bg-[#F5F5F7] px-3 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border-hover)] hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Horizontal Top Database Navbar */}
      <nav
        aria-label="Loyiha bazasi jadvallari"
        className="flex items-center gap-1 overflow-x-auto border-y border-[var(--border)] bg-[#F5F5F7]/70 px-3"
      >
        {TABLES.map((item) => {
          const active = table === item.id;
          const count = totals[item.id] ?? (item.id === 'catalog' ? totals.models : undefined);
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setTable(item.id);
                setPage(1);
              }}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-white text-[var(--accent-hover)]'
                  : 'border-transparent text-[var(--muted)] hover:bg-white/60 hover:text-[var(--foreground)]'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                    : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {count ?? '—'}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Full-Width Data Table */}
      {error ? (
        <div role="alert" className="m-4 rounded border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : loading ? (
        <p role="status" className="p-10 text-center text-xs text-[var(--muted)]">
          Baza yozuvlari yuklanmoqda…
        </p>
      ) : items.length === 0 ? (
        <p className="p-10 text-center text-xs text-[var(--muted)]">
          Bu bo‘limda hozircha yozuv yo‘q.
        </p>
      ) : (
        <div className="max-h-[calc(100vh-16rem)] w-full overflow-auto">
          <table className="w-full min-w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#F5F5F7] text-[var(--muted)]">
              <tr>
                {columns.map((key) => (
                  <th
                    key={key}
                    className="whitespace-nowrap border-b border-[var(--border)] px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wide"
                  >
                    {COLUMN_LABELS[key] || key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={String(item.id ?? index)} className="align-top odd:bg-white even:bg-slate-50/50 hover:bg-[var(--accent-soft)]/30">
                  {columns.map((key) => (
                    <td
                      key={key}
                      title={displayValue(item[key])}
                      className="max-w-80 border-b border-slate-100 px-3.5 py-2.5 text-[var(--foreground)]"
                    >
                      <span
                        className={
                          key === 'id'
                            ? 'block max-w-36 truncate font-mono text-[11px] text-[var(--muted)]'
                            : /^(price|amount|balance|phone|inn|year|freeQuota|wallet|usd|fixed|percentage)/i.test(key)
                              ? 'block max-w-80 whitespace-pre-wrap break-words font-mono tabular-nums'
                              : 'block max-w-80 whitespace-pre-wrap break-words'
                        }
                      >
                        {displayValue(item[key])}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-[var(--border)] bg-white px-4 py-2.5 text-xs text-[var(--muted)]">
        <span className="font-mono tabular-nums">
          {page} / {pageCount}-sahifa
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            aria-label="Oldingi sahifa"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => value - 1)}
            className="grid h-8 w-8 place-items-center rounded border border-[var(--border)] text-[var(--foreground)] hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            aria-label="Keyingi sahifa"
            disabled={page >= pageCount || loading}
            onClick={() => setPage((value) => value + 1)}
            className="grid h-8 w-8 place-items-center rounded border border-[var(--border)] text-[var(--foreground)] hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
