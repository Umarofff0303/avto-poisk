'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import {
  ShieldAlert,
  Coins,
  Receipt,
  Car,
  Settings,
  CheckCircle2,
  XCircle,
  Eye,
  AlertCircle,
  Save,
  RefreshCw,
  Copy,
  ExternalLink,
  Users,
  UserCheck,
  UserPlus,
  Building2,
  Phone,
  Send,
  FileText,
  Plus,
  Clock,
  Check,
  Search,
  MapPin,
  Mail,
  Store,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

interface SystemConfigState {
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  freeListingLimit: number;
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
  manualOverride: boolean;
  adminCardNumber: string;
  adminCardName: string;
}

interface AdminSeller {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  contractNumber: string | null;
  telegramId: string | null;
  telegramUsername: string | null;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  region: string | null;
  specializationBrands: string[];
  walletBalance: number;
  freeQuotaUsed: number;
  createdAt: string;
  _count: {
    listings: number;
    requestOffers: number;
  };
}

interface PendingTopUp {
  id: string;
  amount: number;
  receiptImage: string;
  createdAt: string;
  seller: {
    id: string;
    name: string;
    phone: string;
    walletBalance: number;
  };
}

interface ModerationListing {
  id: string;
  title: string;
  priceUzs: number;
  priceUsd: number;
  status: string;
  sellerName: string;
  createdAt: string;
}

interface AdminApplication {
  id: string;
  userId: string;
  storeName: string;
  phone: string;
  innOrTaxId: string | null;
  address: string;
  region: string;
  specializationBrands: string[];
  notes: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    telegramUsername: string | null;
    telegramId: string | null;
    role: 'BUYER' | 'SELLER' | 'ADMIN';
  };
}

export const dynamic = 'force-dynamic';

export default function SuperAdminPage() {
  const router = useRouter();
  const sessionResult = useSession();
  const session = sessionResult?.data;
  const authStatus = sessionResult?.status || 'loading';

  const [activeTab, setActiveTab] = useState<'MONETIZATION' | 'TOPUPS' | 'APPLICATIONS' | 'SELLERS' | 'CATALOG' | 'ANALYTICS'>('MONETIZATION');

  // Unmatched queries analytics state
  const [unmatchedQueries, setUnmatchedQueries] = useState<Array<{ query: string; count: number; lastSearched: string }>>([]);
  const [totalUnmatchedCount, setTotalUnmatchedCount] = useState(0);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Monetization Config state
  const [config, setConfig] = useState<SystemConfigState>({
    chargeMode: 'FREE',
    freeListingLimit: 20,
    fixedFeeAmount: 5000,
    percentageRate: 2.0,
    usdToUzsRate: 12800,
    manualOverride: false,
    adminCardNumber: '8600 0000 0000 0000',
    adminCardName: 'AvtoPoisk Rasmiy Admin',
  });
  const [configSaving, setConfigSaving] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

  // Top-Up Approval Queue state
  const [pendingTopUps, setPendingTopUps] = useState<PendingTopUp[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [topUpActionLoading, setTopUpActionLoading] = useState<string | null>(null);

  // Sellers & Contract Management state
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [sellerRoleFilter, setSellerRoleFilter] = useState<'ALL' | 'SELLER' | 'BUYER'>('ALL');
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [sellerActionLoading, setSellerActionLoading] = useState<string | null>(null);
  const [newSeller, setNewSeller] = useState({
    name: '',
    phone: '+998',
    contractNumber: `SH-2026/01`,
    telegramUsername: '',
    region: 'Toshkent shahar',
    specializationBrands: 'Chevrolet, Daewoo',
    walletBalance: 0,
  });
  const [sellerSaving, setSellerSaving] = useState(false);
  const [sellerError, setSellerError] = useState<string | null>(null);
  const [sellerSuccess, setSellerSuccess] = useState<string | null>(null);

  // Catalog / Moderation state
  const [pendingListings, setPendingListings] = useState<ModerationListing[]>([]);
  const [newModelBrand, setNewModelBrand] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newModelVinPrefixes, setNewModelVinPrefixes] = useState('');
  const [catalogSaving, setCatalogSaving] = useState(false);

  // Store Applications (Leads) state
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [applicationFilter, setApplicationFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [applicationSearch, setApplicationSearch] = useState('');
  const [approveModalApp, setApproveModalApp] = useState<AdminApplication | null>(null);
  const [approvalContractNumber, setApprovalContractNumber] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);
  const [rejectModalApp, setRejectModalApp] = useState<AdminApplication | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  // Load Admin Data
  const loadAdminData = async () => {
    try {
      const [cfgRes, topRes, listRes, sellerRes, appRes, analyticsRes] = await Promise.all([
        fetch('/api/admin/config'),
        fetch('/api/admin/topup'),
        fetch('/api/admin/listings'),
        fetch('/api/admin/sellers'),
        fetch('/api/admin/applications'),
        fetch('/api/admin/unmatched-queries').catch(() => null),
      ]);

      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        setConfig(cfgData);
      }
      if (topRes.ok) {
        const topData = await topRes.json();
        setPendingTopUps(topData.pendingTopUps || []);
      }
      if (listRes.ok) {
        const listData = await listRes.json();
        setPendingListings(listData.listings || []);
      }
      if (sellerRes.ok) {
        const sellerData = await sellerRes.json();
        setSellers(Array.isArray(sellerData) ? sellerData : []);
      }
      if (appRes.ok) {
        const appData = await appRes.json();
        setApplications(appData.applications || []);
      }
      if (analyticsRes && analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        setUnmatchedQueries(analyticsData.topQueries || []);
        setTotalUnmatchedCount(analyticsData.totalUnmatchedCount || 0);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    }
  };

  const openApproveModal = (app: AdminApplication) => {
    setApproveModalApp(app);
    setApprovalContractNumber(`SH-2026/0${sellers.length + 1}`);
  };

  const openRejectModal = (app: AdminApplication) => {
    setRejectModalApp(app);
    setRejectionReasonText('Do‘kon ma’lumotlari yoki hujjatlar talablarga to‘liq javob bermadi.');
  };

  const handleApproveApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModalApp) return;

    setApproveLoading(true);
    setSellerError(null);
    setSellerSuccess(null);
    try {
      const res = await fetch(`/api/admin/applications/${approveModalApp.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE',
          contractNumber: approvalContractNumber.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Tasdiqlashda xatolik yuz berdi');
      }

      setSellerSuccess(data.message || 'Ariza tasdiqlandi va sotuvchi roliga o‘tkazildi!');
      setApproveModalApp(null);
      setApprovalContractNumber('');
      loadAdminData();
    } catch (err: any) {
      setSellerError(err.message);
    } finally {
      setApproveLoading(false);
    }
  };

  const handleRejectApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalApp) return;

    setRejectLoading(true);
    setSellerError(null);
    setSellerSuccess(null);
    try {
      const res = await fetch(`/api/admin/applications/${rejectModalApp.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT',
          rejectionReason: rejectionReasonText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Rad etishda xatolik yuz berdi');
      }

      setSellerSuccess('Ariza muvaffaqiyatli rad etildi');
      setRejectModalApp(null);
      setRejectionReasonText('');
      loadAdminData();
    } catch (err: any) {
      setSellerError(err.message);
    } finally {
      setRejectLoading(false);
    }
  };

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setSellerSaving(true);
    setSellerError(null);
    setSellerSuccess(null);

    try {
      const brandsArray = newSeller.specializationBrands
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newSeller,
          specializationBrands: brandsArray,
          walletBalance: Number(newSeller.walletBalance) || 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Sotuvchi yaratishda xatolik yuz berdi');
      }

      setSellerSuccess(data.message || 'Sotuvchi muvaffaqiyatli saqlandi');
      setSellerModalOpen(false);
      setNewSeller({
        name: '',
        phone: '+998',
        contractNumber: `SH-2026/0${sellers.length + 2}`,
        telegramUsername: '',
        region: 'Toshkent shahar',
        specializationBrands: 'Chevrolet, Daewoo',
        walletBalance: 0,
      });
      loadAdminData();
    } catch (err: any) {
      setSellerError(err.message);
    } finally {
      setSellerSaving(false);
    }
  };

  const handleToggleRole = async (userId: string, currentRole: 'BUYER' | 'SELLER' | 'ADMIN') => {
    const nextRole = currentRole === 'SELLER' ? 'BUYER' : 'SELLER';
    setSellerActionLoading(userId);

    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          role: nextRole,
        }),
      });

      if (res.ok) {
        loadAdminData();
      }
    } catch (err) {
      console.error('Role update error:', err);
    } finally {
      setSellerActionLoading(null);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Save SystemConfig changes
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaving(true);
    setConfigSaved(false);

    try {
      const res = await fetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });

      if (res.ok) {
        setConfigSaved(true);
        setTimeout(() => setConfigSaved(false), 3000);
      }
    } catch (err) {
      console.error('Save config error:', err);
    } finally {
      setConfigSaving(false);
    }
  };

  // Top-Up Approval action
  const handleTopUpDecision = async (id: string, action: 'APPROVE' | 'REJECT', reason?: string) => {
    setTopUpActionLoading(id);
    try {
      const res = await fetch(`/api/admin/topup/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      });

      if (res.ok) {
        setPendingTopUps((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.error('TopUp action error:', err);
    } finally {
      setTopUpActionLoading(null);
    }
  };

  // Add new Car Model to catalog
  const handleAddCarModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelBrand || !newModelName) return;

    setCatalogSaving(true);
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: newModelBrand,
          name: newModelName,
          vinPrefixes: newModelVinPrefixes.split(',').map((p) => p.trim()).filter(Boolean),
        }),
      });

      if (res.ok) {
        setNewModelName('');
        setNewModelVinPrefixes('');
        alert('Yangi avtomobil modeli katalogga qo‘shildi!');
      }
    } catch (err) {
      console.error('Add car model error:', err);
    } finally {
      setCatalogSaving(false);
    }
  };

  const pendingApplicationsCount = applications.filter((a) => a.status === 'PENDING').length;

  const filteredApplications = applications.filter((app) => {
    const matchesFilter = applicationFilter === 'ALL' ? true : app.status === applicationFilter;
    if (!matchesFilter) return false;
    if (!applicationSearch.trim()) return true;
    const q = applicationSearch.toLowerCase();
    return (
      app.storeName.toLowerCase().includes(q) ||
      app.phone.toLowerCase().includes(q) ||
      (app.innOrTaxId && app.innOrTaxId.toLowerCase().includes(q)) ||
      (app.address && app.address.toLowerCase().includes(q)) ||
      (app.region && app.region.toLowerCase().includes(q)) ||
      (app.user?.name && app.user.name.toLowerCase().includes(q)) ||
      (app.user?.email && app.user.email.toLowerCase().includes(q)) ||
      (app.user?.telegramUsername && app.user.telegramUsername.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-slate-950">
      {/* Admin Top Navbar */}
      <div className="border-b border-slate-200 bg-white px-6 py-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="rounded-xl bg-teal-400 p-2 text-zinc-950">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                AvtoPoisk Super Admin
              </h1>
              <p className="text-xs text-slate-500">
                Monetizatsiya, Humo/Uzcard to‘lovlari va katalog boshqaruvi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center space-x-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Yangilash</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Navigation Tabs */}
        <div className="mb-6 flex space-x-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('MONETIZATION')}
            className={`inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'MONETIZATION'
                ? 'bg-teal-400 text-zinc-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Coins className="h-4 w-4" />
            <span>Monetizatsiya & Valyuta</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('TOPUPS')}
            className={`relative inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'TOPUPS'
                ? 'bg-teal-400 text-zinc-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>To‘lovlarni tasdiqlash</span>
            {pendingTopUps.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] text-white">
                {pendingTopUps.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('APPLICATIONS')}
            className={`relative inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'APPLICATIONS'
                ? 'bg-amber-400 text-zinc-950 shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Do‘kon Arizalari (Leads)</span>
            {pendingApplicationsCount > 0 ? (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white animate-pulse">
                {pendingApplicationsCount} ta yangi
              </span>
            ) : (
              <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                {applications.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SELLERS')}
            className={`inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'SELLERS'
                ? 'bg-teal-400 text-zinc-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Sotuvchilar & Shartnomalar</span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-300">
              {sellers.filter((s) => s.role === 'SELLER').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CATALOG')}
            className={`inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'CATALOG'
                ? 'bg-teal-400 text-zinc-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Car className="h-4 w-4" />
            <span>Avto Katalog & Moderatsiya</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ANALYTICS')}
            className={`inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'ANALYTICS'
                ? 'bg-teal-400 text-zinc-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Bozor Talabi (Top Qidiruvlar)</span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-300">
              {unmatchedQueries.length}
            </span>
          </button>
        </div>

        {/* 1. MONETIZATION & CURRENCY TAB */}
        {activeTab === 'MONETIZATION' && (
          <form
            onSubmit={handleSaveConfig}
            className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Dinamik Monetizatsiya & CBU Valyuta Kursi
                </h2>
                <p className="text-xs text-slate-500">
                  Ushbu sozlamalar saqlangandan so‘ng darhol butun platformada (Web, TMA, Bot) kuchga kiradi.
                </p>
              </div>

              <button
                type="submit"
                disabled={configSaving}
                className="inline-flex items-center space-x-1.5 rounded-xl bg-teal-400 px-5 py-2.5 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-95 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{configSaving ? 'Saqlanmoqda...' : 'Saqlash'}</span>
              </button>
            </div>

            {configSaved && (
              <div className="flex items-center space-x-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Yangi monetizatsiya qoidalari muvaffaqiyatli saqlandi va qo‘llanildi!</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {/* Charge Mode */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  To‘lov tartibi (chargeMode)
                </label>
                <select
                  value={config.chargeMode}
                  onChange={(e) => setConfig({ ...config, chargeMode: e.target.value as any })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="FREE">FREE (Barcha e'lonlar bepul)</option>
                  <option value="FIXED_FEE">FIXED_FEE (Har bir e'lon uchun belgilangan so'm)</option>
                  <option value="PERCENTAGE">PERCENTAGE (Qism narxidan foiz %)</option>
                </select>
              </div>

              {/* Free Listing Limit */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Bepul e‘lonlar soni (freeListingLimit)
                </label>
                <input
                  type="number"
                  value={config.freeListingLimit}
                  onChange={(e) => setConfig({ ...config, freeListingLimit: parseInt(e.target.value, 10) || 0 })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* Fixed Fee Amount */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Belgilangan to‘lov summasi (UZS)
                </label>
                <input
                  type="number"
                  value={config.fixedFeeAmount}
                  onChange={(e) => setConfig({ ...config, fixedFeeAmount: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* Percentage Rate */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Foiz miqdori (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={config.percentageRate}
                  onChange={(e) => setConfig({ ...config, percentageRate: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* USD to UZS Rate */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  USD / UZS Kursi
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={config.usdToUzsRate}
                  onChange={(e) => setConfig({ ...config, usdToUzsRate: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* Manual Override Switch */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  CBU Avtomatik yangilashni o‘chirish
                </label>
                <div className="flex items-center space-x-2 pt-2">
                  <input
                    type="checkbox"
                    id="manualOverride"
                    checked={config.manualOverride}
                    onChange={(e) => setConfig({ ...config, manualOverride: e.target.checked })}
                    className="h-4 w-4 rounded-md border-slate-300 text-teal-400 focus:ring-teal-400"
                  />
                  <label htmlFor="manualOverride" className="text-xs text-slate-600 dark:text-slate-400">
                    Qo‘lda kiritilgan kursni saqlash (CBU API sinxronini chetlab o‘tish)
                  </label>
                </div>
              </div>

              {/* Admin Humo/Uzcard Card */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Admin Humo/Uzcard karta raqami
                </label>
                <input
                  type="text"
                  value={config.adminCardNumber}
                  onChange={(e) => setConfig({ ...config, adminCardNumber: e.target.value })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* Admin Card Name */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Karta egasi ismi
                </label>
                <input
                  type="text"
                  value={config.adminCardName}
                  onChange={(e) => setConfig({ ...config, adminCardName: e.target.value })}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </form>
        )}

        {/* 2. MANUAL TOP-UP APPROVAL QUEUE TAB */}
        {activeTab === 'TOPUPS' && (
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Kutilayotgan to‘lov cheklari navbati ({pendingTopUps.length} ta)
              </h2>
              <p className="text-xs text-slate-500">
                Chekni tekshiring va tasdiqlang. "Tasdiqlash" tugmasi sotuvchi balansiga mablag‘ni zudlik bilan qo‘shadi va unga Telegram orqali xabar yuboradi.
              </p>
            </div>

            {pendingTopUps.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                      <th className="pb-3 font-semibold">Sana</th>
                      <th className="pb-3 font-semibold">Sotuvchi</th>
                      <th className="pb-3 font-semibold">Telefon</th>
                      <th className="pb-3 font-semibold">Summa (UZS)</th>
                      <th className="pb-3 font-semibold">To‘lov cheki</th>
                      <th className="pb-3 font-semibold text-right">Amal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pendingTopUps.map((item) => (
                      <tr key={item.id} className="text-slate-700 dark:text-slate-300">
                        <td className="py-3.5">
                          {new Date(item.createdAt).toLocaleDateString('uz-UZ', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 font-bold text-slate-900 dark:text-white">
                          {item.seller.name}
                        </td>
                        <td className="py-3.5">{item.seller.phone}</td>
                        <td className="py-3.5 font-extrabold text-emerald-600 dark:text-emerald-400">
                          +{new Intl.NumberFormat('uz-UZ').format(item.amount)} so'm
                        </td>
                        <td className="py-3.5">
                          <button
                            type="button"
                            onClick={() => setPreviewImage(item.receiptImage)}
                            className="inline-flex items-center space-x-1 rounded-lg bg-teal-50 px-2 py-1 font-semibold text-teal-500 hover:bg-teal-50 dark:bg-teal-950/60 dark:text-teal-200"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Chekni ko‘rish</span>
                          </button>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              disabled={topUpActionLoading === item.id}
                              onClick={() => handleTopUpDecision(item.id, 'APPROVE')}
                              className="inline-flex items-center space-x-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Tasdiqlash</span>
                            </button>

                            <button
                              type="button"
                              disabled={topUpActionLoading === item.id}
                              onClick={() => {
                                const reason = prompt('Rad etish sababini kiriting:') || '';
                                handleTopUpDecision(item.id, 'REJECT', reason);
                              }}
                              className="inline-flex items-center space-x-1 rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700 transition-all hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Rad etish</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Kutilayotgan to‘lov so‘rovlari mavjud emas. Barcha to‘lovlar tasdiqlangan!
              </div>
            )}
          </div>
        )}

        {/* 3. STORE APPLICATIONS (LEADS) TAB */}
        {activeTab === 'APPLICATIONS' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-amber-500" />
                  Do‘kon Ochish Arizalari & Leads ({applications.length} ta)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Foydalanuvchilar platformada sotuvchi bo‘lish uchun topshirgan arizalari. Tekshirib, shartnoma raqamini biriktirib tasdiqlang yoki rad eting.
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={applicationSearch}
                  onChange={(e) => setApplicationSearch(e.target.value)}
                  placeholder="Do‘kon, telefon, STIR, manzil..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-9 pr-4 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            {sellerSuccess && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{sellerSuccess}</span>
              </div>
            )}

            {sellerError && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-semibold text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{sellerError}</span>
              </div>
            )}

            {/* Filter buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setApplicationFilter('ALL')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  applicationFilter === 'ALL'
                    ? 'bg-zinc-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                Barchasi ({applications.length})
              </button>
              <button
                type="button"
                onClick={() => setApplicationFilter('PENDING')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  applicationFilter === 'PENDING'
                    ? 'bg-amber-500 text-zinc-950 font-black'
                    : 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Kutilayotgan ({pendingApplicationsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicationFilter('APPROVED')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  applicationFilter === 'APPROVED'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Tasdiqlangan ({applications.filter((a) => a.status === 'APPROVED').length})</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicationFilter('REJECTED')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  applicationFilter === 'REJECTED'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                }`}
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Rad etilgan ({applications.filter((a) => a.status === 'REJECTED').length})</span>
              </button>
            </div>

            {/* Applications Table */}
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">Do‘kon / Ariza Beruvchi</th>
                      <th className="px-6 py-4">STIR (INN) / JSHSHIR</th>
                      <th className="px-6 py-4">Aloqa & Manzil</th>
                      <th className="px-6 py-4">Telegram</th>
                      <th className="px-6 py-4">Brendlar</th>
                      <th className="px-6 py-4">Sana & Holat</th>
                      <th className="px-6 py-4 text-right">Moderatsiya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredApplications.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-6 py-4">
                          <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Store className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            <span>{app.storeName}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {app.user.name || 'Nomsiz user'}
                            </span>
                            <span>•</span>
                            <span>{app.user.email || 'Email yo‘q'}</span>
                          </div>
                          {app.notes && (
                            <div className="mt-1.5 max-w-xs text-[11px] italic text-slate-500 dark:text-slate-400">
                              "{app.notes}"
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {app.innOrTaxId ? (
                            <span className="inline-block rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {app.innOrTaxId}
                            </span>
                          ) : (
                            <span className="text-slate-400">Kiritilmagan</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                            <Phone className="h-3 w-3 text-slate-400" />
                            <span>{app.phone}</span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                            <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]" title={`${app.region}, ${app.address}`}>
                              {app.region}, {app.address}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {app.user.telegramUsername ? (
                            <div className="inline-flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400">
                              <Send className="h-3 w-3" />
                              <span>@{app.user.telegramUsername}</span>
                            </div>
                          ) : app.user.telegramId ? (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              ID: {app.user.telegramId}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal">Ulanmagan</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {app.specializationBrands.map((b) => (
                              <span
                                key={b}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-[11px] text-slate-400 mb-1">
                            {new Date(app.createdAt).toLocaleDateString('uz-UZ', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                          {app.status === 'PENDING' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-500 border border-amber-500/30">
                              <Clock className="h-3 w-3" />
                              <span>Kutilmoqda</span>
                            </span>
                          )}
                          {app.status === 'APPROVED' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Tasdiqlangan</span>
                            </span>
                          )}
                          {app.status === 'REJECTED' && (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-rose-400 border border-rose-500/30">
                                <XCircle className="h-3 w-3" />
                                <span>Rad etilgan</span>
                              </span>
                              {app.rejectionReason && (
                                <p className="mt-1 text-[10px] text-rose-400 max-w-[150px] truncate" title={app.rejectionReason}>
                                  {app.rejectionReason}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {app.status === 'PENDING' ? (
                            <div className="flex items-center justify-end space-x-2">
                              <button
                                type="button"
                                onClick={() => openApproveModal(app)}
                                className="inline-flex items-center space-x-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Tasdiqlash</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(app)}
                                className="inline-flex items-center space-x-1 rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700 transition-all hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Rad etish</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {app.status === 'APPROVED' ? 'Sotuvchi faol' : 'Ko‘rib chiqilgan'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredApplications.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400">
                  {applications.length === 0
                    ? 'Hozircha yangi do‘kon ochish arizalari mavjud emas.'
                    : 'Filtr bo‘yicha mos arizalar topilmadi.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. SELLERS & CONTRACT MANAGEMENT TAB */}
        {activeTab === 'SELLERS' && (
          <div className="space-y-6">
            {pendingApplicationsCount > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-3xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs font-semibold text-amber-400 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-amber-500/20 p-2.5 text-amber-400 shrink-0">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-300">
                      Yangi do‘kon ochish uchun {pendingApplicationsCount} ta ko‘rib chiqilmagan ariza mavjud!
                    </p>
                    <p className="text-[11px] text-amber-400/80 mt-0.5">
                      Foydalanuvchilar shartlar bilan tanishib ariza topshirgan. Shartnoma raqami biriktirib tasdiqlang yoki rad eting.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('APPLICATIONS')}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 transition-all hover:bg-amber-300 active:scale-95 shrink-0"
                >
                  Arizalarni ko‘rish ({pendingApplicationsCount})
                </button>
              </div>
            )}

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-teal-500" />
                  Sotuvchilar & Shartnomalar Boshqaruvi
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Sotuvchilar rasmiy shartnoma asosida ro‘yxatdan o‘tkaziladi. Xaridorlar (Buyer) esa tizimga erkin kiradi.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSellerModalOpen(true)}
                className="inline-flex items-center space-x-2 rounded-2xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98 shadow-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Yangi Sotuvchi Qo‘shish (Shartnoma)</span>
              </button>
            </div>

            {sellerSuccess && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{sellerSuccess}</span>
              </div>
            )}

            {sellerError && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-semibold text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{sellerError}</span>
              </div>
            )}

            {/* Filter buttons */}
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => setSellerRoleFilter('ALL')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  sellerRoleFilter === 'ALL'
                    ? 'bg-zinc-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                Barchasi ({sellers.length})
              </button>
              <button
                type="button"
                onClick={() => setSellerRoleFilter('SELLER')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  sellerRoleFilter === 'SELLER'
                    ? 'bg-teal-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                Faqat Sotuvchilar ({sellers.filter((s) => s.role === 'SELLER').length})
              </button>
              <button
                type="button"
                onClick={() => setSellerRoleFilter('BUYER')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  sellerRoleFilter === 'BUYER'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                Xaridorlar ({sellers.filter((s) => s.role === 'BUYER').length})
              </button>
            </div>

            {/* Sellers List Table */}
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">Sotuvchi / Do‘kon</th>
                      <th className="px-6 py-4">Shartnoma #</th>
                      <th className="px-6 py-4">Aloqa & Shahar</th>
                      <th className="px-6 py-4">Telegram Holati</th>
                      <th className="px-6 py-4">Ixtisoslashuv</th>
                      <th className="px-6 py-4">E'lonlar</th>
                      <th className="px-6 py-4">Balans</th>
                      <th className="px-6 py-4">Rol / Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sellers
                      .filter((s) => (sellerRoleFilter === 'ALL' ? true : s.role === sellerRoleFilter))
                      .map((seller) => (
                        <tr key={seller.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {seller.name || 'Nomsiz'}
                            </div>
                            <div className="text-[11px] text-slate-400">{seller.email || seller.phone || '—'}</div>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-amber-500">
                            {seller.contractNumber || <span className="text-slate-400 font-normal">Mavjud emas</span>}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">{seller.phone || '—'}</div>
                            <div className="text-[11px] text-slate-400">{seller.region || 'Toshkent'}</div>
                          </td>
                          <td className="px-6 py-4">
                            {seller.telegramId ? (
                              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>@{seller.telegramUsername || seller.telegramId}</span>
                              </div>
                            ) : seller.telegramUsername ? (
                              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-400" title="Bot yoki Mini App ochishi bilanoq avtomatik ulanadi">
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                <span>@{seller.telegramUsername} (Kutilmoqda)</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 font-normal">Ulanmagan</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                              {seller.specializationBrands && seller.specializationBrands.length > 0 ? (
                                seller.specializationBrands.map((b) => (
                                  <span key={b} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    {b}
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-400">Barchasi</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-semibold">
                            {seller._count?.listings || 0} ta e'lon
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-teal-500">
                            {seller.walletBalance.toLocaleString()} UZS
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  seller.role === 'SELLER'
                                    ? 'bg-teal-500/10 text-teal-400 border border-teal-500/30'
                                    : seller.role === 'ADMIN'
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {seller.role}
                              </span>

                              {seller.role !== 'ADMIN' && (
                                <button
                                  type="button"
                                  disabled={sellerActionLoading === seller.id}
                                  onClick={() => handleToggleRole(seller.id, seller.role)}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                                    seller.role === 'SELLER'
                                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                      : 'bg-teal-500 text-zinc-950 hover:bg-teal-400'
                                  }`}
                                >
                                  {sellerActionLoading === seller.id
                                    ? '...'
                                    : seller.role === 'SELLER'
                                    ? 'Xaridor qilish'
                                    : 'Sotuvchi qilish'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {sellers.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400">
                  Ro‘yxatda sotuvchilar mavjud emas. Yangi sotuvchi qo‘shish tugmasi orqali shartnoma bilan qo‘shing.
                </div>
              )}
            </div>

            {/* Create Seller Modal */}
            {sellerModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
                <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FileText className="h-5 w-5 text-teal-400" />
                      Yangi Sotuvchi Qo‘shish (Shartnoma)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSellerModalOpen(false)}
                      className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <XCircle className="h-5 w-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateSeller} className="mt-4 space-y-4 text-xs">
                    <div>
                      <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                        Do‘kon / Sotuvchi nomi *
                      </label>
                      <input
                        type="text"
                        value={newSeller.name}
                        onChange={(e) => setNewSeller({ ...newSeller, name: e.target.value })}
                        placeholder="Masalan: GM Original Ehtiyot Qismlari"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                          Shartnoma raqami *
                        </label>
                        <input
                          type="text"
                          value={newSeller.contractNumber}
                          onChange={(e) => setNewSeller({ ...newSeller, contractNumber: e.target.value })}
                          placeholder="Masalan: SH-2026/042"
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          required
                        />
                      </div>

                      <div>
                        <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                          Telefon raqami *
                        </label>
                        <input
                          type="text"
                          value={newSeller.phone}
                          onChange={(e) => setNewSeller({ ...newSeller, phone: e.target.value })}
                          placeholder="+998901234567"
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                          Telegram @username
                        </label>
                        <input
                          type="text"
                          value={newSeller.telegramUsername}
                          onChange={(e) => setNewSeller({ ...newSeller, telegramUsername: e.target.value })}
                          placeholder="Masalan: avto_dilshod"
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <p className="mt-1 text-[10px] text-slate-400">
                          Sotuvchi botni ochishi bilanoq akkaunti avtomatik ulanadi
                        </p>
                      </div>

                      <div>
                        <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                          Hudud / Bozor
                        </label>
                        <input
                          type="text"
                          value={newSeller.region}
                          onChange={(e) => setNewSeller({ ...newSeller, region: e.target.value })}
                          placeholder="Toshkent shahar, Sergeli bozori"
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                        Ixtisoslashgan avto brendlari (vergul bilan ajrating)
                      </label>
                      <input
                        type="text"
                        value={newSeller.specializationBrands}
                        onChange={(e) => setNewSeller({ ...newSeller, specializationBrands: e.target.value })}
                        placeholder="Chevrolet, Daewoo, Hyundai, Kia, BYD"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                        Boshlang‘ich hamyon balansi (UZS)
                      </label>
                      <input
                        type="number"
                        value={newSeller.walletBalance}
                        onChange={(e) => setNewSeller({ ...newSeller, walletBalance: Number(e.target.value) || 0 })}
                        placeholder="0"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>

                    <div className="flex space-x-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setSellerModalOpen(false)}
                        className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 py-3 font-bold text-slate-700 transition-all hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Bekor qilish
                      </button>
                      <button
                        type="submit"
                        disabled={sellerSaving}
                        className="flex-1 rounded-2xl bg-teal-400 py-3 font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98 disabled:opacity-50"
                      >
                        {sellerSaving ? 'Saqlanmoqda...' : 'Sotuvchi qilib saqlash'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. CATALOG & MODERATION TAB */}
        {activeTab === 'CATALOG' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Add Car Model Form */}
            <form
              onSubmit={handleAddCarModel}
              className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Yangi Avtomobil Modeli Qo‘shish
              </h2>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Brend
                </label>
                <select
                  value={newModelBrand}
                  onChange={(e) => setNewModelBrand(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                >
                  <option value="">Brendni tanlang</option>
                  <option value="chevrolet">Chevrolet</option>
                  <option value="daewoo">Daewoo</option>
                  <option value="byd">BYD</option>
                  <option value="hyundai">Hyundai</option>
                  <option value="kia">Kia</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Model nomi
                </label>
                <input
                  type="text"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="Masalan: Monza, Equinox, Song Plus"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  VIN Prefikslari (vergul bilan ajratilgan)
                </label>
                <input
                  type="text"
                  value={newModelVinPrefixes}
                  onChange={(e) => setNewModelVinPrefixes(e.target.value)}
                  placeholder="Masalan: XWB4, KL1S"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={catalogSaving}
                className="w-full rounded-2xl bg-teal-400 py-3 text-xs font-bold text-zinc-950 transition-all hover:bg-teal-300 active:scale-98 disabled:opacity-50"
              >
                {catalogSaving ? 'Qo‘shilmoqda...' : 'Katalogga qo‘shish'}
              </button>
            </form>

            {/* Listings Moderation List */}
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                E'lonlar moderatsiyasi
              </h2>

              <div className="space-y-2">
                {pendingListings.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="text-slate-400">
                        {item.sellerName} • {new Intl.NumberFormat('uz-UZ').format(item.priceUzs)} so'm
                      </div>
                    </div>

                    <div className="flex space-x-1.5">
                      <button
                        type="button"
                        onClick={() => alert(`Listing ${item.id} tasdiqlandi`)}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        Tasdiqlash
                      </button>
                      <button
                        type="button"
                        onClick={() => alert(`Listing ${item.id} rad etildi`)}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
                      >
                        Rad etish
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. DEMAND ANALYTICS TAB */}
        {activeTab === 'ANALYTICS' && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-teal-500" />
                    <span>Bozor Talabi Tahlili (Top Topilmagan Qidiruvlar)</span>
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Xaridorlar platformada eng ko‘p qidirgan, lekin natija topolmagan ehtiyot qismlari ro‘yxati.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="rounded-2xl bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                    Jami qidiruvlar: {totalUnmatchedCount} ta
                  </div>
                  <div className="rounded-2xl bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Noyob detallar: {unmatchedQueries.length} ta
                  </div>
                </div>
              </div>

              {unmatchedQueries.length > 0 ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                        <th className="pb-3 font-semibold">#</th>
                        <th className="pb-3 font-semibold">Qidirilgan ehtiyot qismi</th>
                        <th className="pb-3 font-semibold text-center">Talab soni</th>
                        <th className="pb-3 font-semibold">Oxirgi qidiruv</th>
                        <th className="pb-3 font-semibold text-right">Tavsiya etilgan harakat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {unmatchedQueries.map((item, idx) => (
                        <tr key={item.query} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3">
                            <span className="font-bold text-slate-900 capitalize dark:text-white">
                              {item.query}
                            </span>
                          </td>
                          <td className="py-3 text-center">
                            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                              {item.count} marta
                            </span>
                          </td>
                          <td className="py-3 text-slate-500">
                            {new Date(item.lastSearched).toLocaleDateString('uz-UZ', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 text-right">
                            <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                              Bozor sotuvchilariga e'lon berishni tavsiya qilish
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                  Hozircha natijasiz qidiruvlar qayd etilmagan. Barcha qidiruvlar bo‘yicha e'lonlar topilmoqda!
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Receipt Image Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs"
        >
          <div className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-2 dark:bg-slate-900">
            <img
              src={previewImage}
              alt="To'lov cheki skrinshoti"
              className="max-h-[85vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Approve Application Modal */}
      {approveModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                Do‘kon arizasini tasdiqlash
              </h3>
              <button
                type="button"
                onClick={() => setApproveModalApp(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleApproveApplication} className="mt-4 space-y-4 text-xs">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex justify-between">
                  <span className="text-slate-400">Do‘kon nomi:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{approveModalApp.storeName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Ariza beruvchi:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {approveModalApp.user.name || 'Nomsiz'} ({approveModalApp.user.email || 'Email yo‘q'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Telefon:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{approveModalApp.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">STIR (INN) / JSHSHIR:</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {approveModalApp.innOrTaxId || 'Kiritilmagan'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Manzil:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {approveModalApp.region}, {approveModalApp.address}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                  Rasmiy shartnoma raqami *
                </label>
                <input
                  type="text"
                  value={approvalContractNumber}
                  onChange={(e) => setApprovalContractNumber(e.target.value)}
                  placeholder="Masalan: SH-2026/042"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Ushbu shartnoma raqami sotuvchi profiliga biriktiriladi va foydalanuvchi avtomatik ravishda <strong>SELLER</strong> roliga o‘tkaziladi.
                </p>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveModalApp(null)}
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 py-3 font-bold text-slate-700 transition-all hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={approveLoading}
                  className="flex-1 rounded-2xl bg-emerald-600 py-3 font-bold text-white transition-all hover:bg-emerald-700 active:scale-98 disabled:opacity-50"
                >
                  {approveLoading ? 'Tasdiqlanmoqda...' : 'Tasdiqlash & Shartnoma berish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Application Modal */}
      {rejectModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <XCircle className="h-5 w-5 text-rose-500" />
                Arizani rad etish
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalApp(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRejectApplication} className="mt-4 space-y-4 text-xs">
              <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 space-y-1.5 dark:border-rose-900/40 dark:bg-rose-950/20">
                <div className="font-bold text-slate-900 dark:text-white">
                  {rejectModalApp.storeName} ({rejectModalApp.phone})
                </div>
                <div className="text-[11px] text-slate-500">
                  Foydalanuvchi: {rejectModalApp.user.email || rejectModalApp.user.name}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-300">
                  Rad etish sababi *
                </label>
                <textarea
                  value={rejectionReasonText}
                  onChange={(e) => setRejectionReasonText(e.target.value)}
                  placeholder="Sababini yozing (masalan: Bozor manzilini aniqroq ko'rsating)..."
                  rows={3}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Ushbu sabab foydalanuvchining sahifasida ko‘rinadi va u kamchiliklarni to‘g‘rilab qayta ariza topshira oladi.
                </p>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalApp(null)}
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 py-3 font-bold text-slate-700 transition-all hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={rejectLoading}
                  className="flex-1 rounded-2xl bg-rose-600 py-3 font-bold text-white transition-all hover:bg-rose-700 active:scale-98 disabled:opacity-50"
                >
                  {rejectLoading ? 'Rad etilmoqda...' : 'Rad etish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

