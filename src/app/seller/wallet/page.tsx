'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect } from 'react';
import { Wallet, CreditCard, Copy, Check, Upload, Clock, AlertCircle, ArrowUpRight, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { ImageUploader } from '@/components/upload/ImageUploader';

interface WalletData {
  walletBalance: number;
  freeQuotaUsed: number;
  freeListingLimit: number;
  adminCardNumber: string;
  adminCardName: string;
  transactions: TransactionItem[];
}

interface TransactionItem {
  id: string;
  amount: number;
  type: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
  receiptImage?: string | null;
  createdAt: string;
  adminNotes?: string | null;
}

export default function SellerWalletPage() {
  const [data, setData] = useState<WalletData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Top-Up Form states
  const [topUpAmount, setTopUpAmount] = useState('');
  const [receiptUrls, setReceiptUrls] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);

  // Load wallet data
  const loadWallet = async () => {
    try {
      const res = await fetch('/api/seller/wallet');
      if (!res.ok) throw new Error('Hamyon ma’lumotlarini yuklab bo‘lmadi.');
      const json = await res.json();
      setData(json);
      setLoadError(null);
    } catch (err) {
      console.error('Failed to load wallet data:', err);
      setLoadError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWallet();
  }, []);

  const handleCopyCard = () => {
    if (data?.adminCardNumber) {
      navigator.clipboard.writeText(data.adminCardNumber.replace(/\s+/g, ''));
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2000);
    }
  };

  const handleTopUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(false);

    const amountNum = parseFloat(topUpAmount.replace(/\D/g, ''));
    if (!amountNum || amountNum < 10000) {
      setSubmitError('Minimal to‘lov summasi: 10 000 so‘m');
      return;
    }

    if (receiptUrls.length === 0) {
      setSubmitError('Iltimos, to‘lov chekining rasmini (skrinshotini) yuklang');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/seller/wallet/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountNum,
          receiptImage: receiptUrls[0],
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'So‘rovni yuborishda xatolik yuz berdi');
      }

      setSubmitSuccess(true);
      setTopUpAmount('');
      setReceiptUrls([]);
      loadWallet();
    } catch (err: any) {
      setSubmitError(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!data && loadError) return <div className="catalog-width py-12" role="alert"><div className="rounded border border-slate-200 bg-white p-6"><h1 className="text-lg font-semibold">Hamyon ochilmadi</h1><p className="mt-2 text-sm text-slate-500">{loadError}</p><button type="button" onClick={() => { setIsLoading(true); void loadWallet(); }} className="mt-4 rounded border border-slate-300 px-4 py-2 text-sm font-semibold">Qayta urinish</button></div></div>;

  const freePercent = data
    ? Math.min(100, Math.round((data.freeQuotaUsed / Math.max(1, data.freeListingLimit)) * 100))
    : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Sotuvchi hamyoni & Bepul limitlar
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Hisobingizni to‘ldiring va e‘lonlar joylashtirish kvotasini boshqaring.
        </p>
      </div>

      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Balance Card */}
        <div className="rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] p-6 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-50">
              Joriy hisob balansi
            </span>
            <Wallet className="h-6 w-6 text-blue-100" />
          </div>
          <div className="mt-3 text-3xl font-black">
            {new Intl.NumberFormat('uz-UZ').format(data?.walletBalance || 0)}{' '}
            <span className="text-lg font-medium text-blue-50">so'm</span>
          </div>
          <p className="mt-2 text-xs text-blue-50/80">
            Balans pullik e'lonlar va CSV import jarayonidagi xizmat haqlariga sarflanadi.
          </p>
        </div>

        {/* Free Quota Card */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bepul e'lonlar kvotasi
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {data?.freeQuotaUsed || 0} / {data?.freeListingLimit || 20}
            </span>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Ishlatildi</span>
              <span>{freePercent}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${freePercent}%` }}
              />
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Dastlabki {data?.freeListingLimit || 20} ta e'loningiz bepul! Kvotadan oshgach, tizim
            sozlamalariga asosan to‘lov olinadi.
          </p>
        </div>
      </div>

      {/* Manual Top-Up Form */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Humo / Uzcard orqali hisobni to‘ldirish
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Quyidagi ma'muriyat kartasiga to‘lov qiling va to‘lov skrinshotini yuklang. Admin
          tasdiqlagach, pul bir necha daqiqada balansingizga tushadi.
        </p>

        {/* Admin Card Box */}
        <div className="mt-4 flex flex-col justify-between rounded-lg border border-blue-50 bg-blue-50/60 p-4 sm:flex-row sm:items-center dark:border-blue-800/40 dark:bg-blue-950/30">
          <div className="flex items-center space-x-3">
            <div className="rounded-md bg-[#007AFF] p-2.5 text-white">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono text-base font-bold tracking-wider text-slate-900 dark:text-white">
                {data?.adminCardNumber || '8600 0000 0000 0000'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {data?.adminCardName || 'AvtoPoisk Rasmiy Admin'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCard}
            className="mt-3 inline-flex items-center justify-center space-x-1.5 rounded-md bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-100 sm:mt-0 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copiedCard ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-600">Nusxa olindi!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Kartani nusxalash</span>
              </>
            )}
          </button>
        </div>

        {/* Tezkor P2P To‘lov havolalari (Click va Payme) */}
        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <a
            href={`https://my.click.uz/clickp2p?card=${(data?.adminCardNumber || '8600000000000000').replace(/\s+/g, '')}${
              topUpAmount ? `&amount=${parseInt(topUpAmount.replace(/\D/g, ''), 10)}` : ''
            }`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center space-x-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 py-2.5 px-4 text-xs font-bold text-white shadow-xs transition-all hover:opacity-90 active:scale-98"
          >
            <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse" />
            <span>Click orqali to‘lash</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>

          <a
            href={`https://payme.uz/fallback/p2p?to=${(data?.adminCardNumber || '8600000000000000').replace(/\s+/g, '')}${
              topUpAmount ? `&amount=${parseInt(topUpAmount.replace(/\D/g, ''), 10) * 100}` : ''
            }`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center space-x-2 rounded-lg bg-gradient-to-r from-blue-600 to-emerald-600 py-2.5 px-4 text-xs font-bold text-white shadow-xs transition-all hover:opacity-90 active:scale-98"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-200 animate-pulse" />
            <span>Payme orqali to‘lash</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>

        {/* Submit Form */}
        <form onSubmit={handleTopUpSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              O‘tkazilgan summa (UZS)
            </label>
            <input
              type="text"
              value={topUpAmount}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, '');
                setTopUpAmount(clean ? new Intl.NumberFormat('uz-UZ').format(parseInt(clean, 10)) : '');
              }}
              placeholder="Masalan: 50 000"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              To‘lov cheki skrinshoti (Xavfsiz himoyalangan serverda saqlanadi)
            </label>
            <ImageUploader
              uploadEndpoint="/api/upload?type=receipt"
              onUploadComplete={(urls) => setReceiptUrls(urls)}
              maxImages={1}
            />
          </div>

          {submitError && (
            <div className="flex items-center space-x-2 rounded-md bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div className="flex items-center space-x-2 rounded-md bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                To‘lov so‘rovi muvaffaqiyatli qabul qilindi! Admin tekshirib tasdiqlagach, hisobingiz to‘ldiriladi.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-[#007AFF] py-3.5 text-sm font-bold text-white transition-all hover:bg-[#0062CC] active:scale-98 disabled:opacity-50"
          >
            {isSubmitting ? 'Yuborilmoqda...' : 'Tasdiqlash uchun yuborish'}
          </button>
        </form>
      </div>

      {/* Transaction History Table */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Tranzaksiyalar tarixi
        </h3>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                <th className="pb-3 font-semibold">Sana</th>
                <th className="pb-3 font-semibold">Turi</th>
                <th className="pb-3 font-semibold">Summa</th>
                <th className="pb-3 font-semibold">Holat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data?.transactions && data.transactions.length > 0 ? (
                data.transactions.map((tx) => (
                  <tr key={tx.id} className="text-slate-700 dark:text-slate-300">
                    <td className="py-3">
                      {new Date(tx.createdAt).toLocaleDateString('uz-UZ', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 font-medium">
                      {tx.type === 'TOP_UP' ? "Hamyonni to'ldirish" : "E'lon joylashtirish to'lovi"}
                    </td>
                    <td className="py-3 font-bold">
                      {tx.type === 'TOP_UP' ? '+' : '-'}
                      {new Intl.NumberFormat('uz-UZ').format(tx.amount)} so'm
                    </td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          tx.status === 'APPROVED' || tx.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : tx.status === 'PENDING'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {tx.status === 'APPROVED' || tx.status === 'COMPLETED'
                          ? 'Tasdiqlangan'
                          : tx.status === 'PENDING'
                          ? 'Kutilmoqda'
                          : 'Rad etilgan'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Hozircha hech qanday tranzaksiya mavjud emas
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

