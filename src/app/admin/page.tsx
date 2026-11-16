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

export const dynamic = 'force-dynamic';

export default function SuperAdminPage() {
  const router = useRouter();
  const sessionResult = useSession();
  const session = sessionResult?.data;
  const authStatus = sessionResult?.status || 'loading';

  const [activeTab, setActiveTab] = useState<'MONETIZATION' | 'TOPUPS' | 'CATALOG'>('MONETIZATION');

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

  // Catalog / Moderation state
  const [pendingListings, setPendingListings] = useState<ModerationListing[]>([]);
  const [newModelBrand, setNewModelBrand] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newModelVinPrefixes, setNewModelVinPrefixes] = useState('');
  const [catalogSaving, setCatalogSaving] = useState(false);

  // Load Admin Data
  const loadAdminData = async () => {
    try {
      const [cfgRes, topRes, listRes] = await Promise.all([
        fetch('/api/admin/config'),
        fetch('/api/admin/topup'),
        fetch('/api/admin/listings'),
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
    } catch (err) {
      console.error('Failed to load admin data:', err);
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

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-slate-950">
      {/* Admin Top Navbar */}
      <div className="border-b border-slate-200 bg-white px-6 py-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="rounded-xl bg-purple-600 p-2 text-white">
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
                ? 'bg-blue-600 text-white shadow-sm'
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
                ? 'bg-blue-600 text-white shadow-sm'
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
            onClick={() => setActiveTab('CATALOG')}
            className={`inline-flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'CATALOG'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Car className="h-4 w-4" />
            <span>Avto Katalog & Moderatsiya</span>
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
                className="inline-flex items-center space-x-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-50"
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
                    className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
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
                            className="inline-flex items-center space-x-1 rounded-lg bg-blue-50 px-2 py-1 font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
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

        {/* 3. CATALOG & MODERATION TAB */}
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
                className="w-full rounded-2xl bg-blue-600 py-3 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-98 disabled:opacity-50"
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
    </div>
  );
}

