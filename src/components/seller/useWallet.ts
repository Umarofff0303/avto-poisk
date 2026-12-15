'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';

export interface WalletData {
  chargeMode: 'FREE' | 'PERCENTAGE' | 'FIXED_FEE';
  fixedFeeAmount: number;
  percentageRate: number;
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

export function useWallet() {
  const [data, setData] = useState<WalletData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Top-Up Form states
  const [topUpAmount, setTopUpAmount] = useState('');
  const [receiptUrls, setReceiptUrls] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filter, setFilter] = useState('ALL');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);

  // Load wallet data
  const loadWallet = async () => {
    try {
      const res = await fetch('/api/seller/wallet', { cache: 'no-store' });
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
      if (!navigator.clipboard) {
        toast.error('Karta raqamini qo‘lda nusxalang');
        return;
      }
      navigator.clipboard.writeText(data.adminCardNumber.replace(/\s+/g, '')).then(() => {
        setCopiedCard(true);
        toast.success('Karta raqami nusxalandi');
        setTimeout(() => setCopiedCard(false), 2000);
      }).catch(() => toast.error('Karta raqamini nusxalab bo‘lmadi'));
    }
  };

  const handleTopUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (isSubmitting || uploading || !data?.adminCardNumber) return;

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

      setOpen(false);
      setFilter('ALL');
      toast.success('To‘lov so‘rovi qabul qilindi');
      setTopUpAmount('');
      setReceiptUrls([]);
      loadWallet();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Xatolik yuz berdi';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };


  const rows = data?.transactions.filter(item => filter === 'ALL' || item.status === filter ||
    (filter === 'APPROVED' && item.status === 'COMPLETED')) ?? [];
  return { data, rows, filter, setFilter, loadWallet, isLoading, loadError, open, setOpen, uploading, setUploading,
    topUpAmount, setTopUpAmount, receiptUrls, setReceiptUrls, isSubmitting, submitError, copiedCard, handleCopyCard, handleTopUpSubmit };
}

export const amountText = (value: number) => new Intl.NumberFormat('fr-FR').format(value).replace(/[\u202f\u00a0]/g, ' ');
export function tariff(data: WalletData) {
  if (data.chargeMode === 'FREE') return 'Barcha e’lonlar bepul';
  if (data.chargeMode === 'FIXED_FEE') return 'Har bir e’lon uchun ' + amountText(data.fixedFeeAmount) + ' so‘m';
  return 'E’lon narxining ' + data.percentageRate + '%';
}
