'use client';

import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { toast } from 'sonner';
import type { SystemConfigState } from './types';

interface AdminMonetizationTabProps {
  config: SystemConfigState;
  setConfig: React.Dispatch<React.SetStateAction<SystemConfigState>>;
}

/** Admin monetization mode, CBU currency rate, and card settings form. */
export function AdminMonetizationTab({ config, setConfig }: AdminMonetizationTabProps) {
  const [configSaving, setConfigSaving] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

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
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Sozlamalarni saqlab bo‘lmadi');
      }
      setConfigSaved(true);
      toast.success('Monetizatsiya va valyuta sozlamalari saqlandi');
      setTimeout(() => setConfigSaved(false), 3000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi');
    } finally {
      setConfigSaving(false);
    }
  };

  const inputClass =
    'w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-2.5 text-xs font-bold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none';

  return (
    <form
      onSubmit={handleSaveConfig}
      className="space-y-6 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--foreground)]">
            Dinamik Monetizatsiya & CBU Valyuta Kursi
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Ushbu sozlamalar saqlangandan so‘ng darhol butun platformada (Web, TMA, Bot) kuchga kiradi.
          </p>
        </div>

        <button
          type="submit"
          disabled={configSaving}
          className="inline-flex items-center space-x-1.5 rounded bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{configSaving ? 'Saqlanmoqda...' : 'Saqlash'}</span>
        </button>
      </div>

      {configSaved && (
        <div className="flex items-center space-x-2 rounded bg-emerald-50 p-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Yangi monetizatsiya qoidalari muvaffaqiyatli saqlandi va qo‘llanildi!</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            To‘lov tartibi (chargeMode)
          </label>
          <select
            value={config.chargeMode}
            onChange={(e) => setConfig({ ...config, chargeMode: e.target.value as SystemConfigState['chargeMode'] })}
            className={inputClass}
          >
            <option value="FREE">FREE (Barcha e&apos;lonlar bepul)</option>
            <option value="FIXED_FEE">FIXED_FEE (Har bir e&apos;lon uchun belgilangan so&apos;m)</option>
            <option value="PERCENTAGE">PERCENTAGE (Qism narxidan foiz %)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            Bepul e‘lonlar soni (freeListingLimit)
          </label>
          <input
            type="number"
            value={config.freeListingLimit}
            onChange={(e) => setConfig({ ...config, freeListingLimit: parseInt(e.target.value, 10) || 0 })}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            Belgilangan to‘lov summasi (UZS)
          </label>
          <input
            type="number"
            value={config.fixedFeeAmount}
            onChange={(e) => setConfig({ ...config, fixedFeeAmount: parseFloat(e.target.value) || 0 })}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            Foiz miqdori (%)
          </label>
          <input
            type="number"
            step="0.1"
            value={config.percentageRate}
            onChange={(e) => setConfig({ ...config, percentageRate: parseFloat(e.target.value) || 0 })}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            USD / UZS Kursi
          </label>
          <input
            type="number"
            step="0.01"
            value={config.usdToUzsRate}
            onChange={(e) => setConfig({ ...config, usdToUzsRate: parseFloat(e.target.value) || 0 })}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            CBU Avtomatik yangilashni o‘chirish
          </label>
          <div className="flex items-center space-x-2 pt-2">
            <input
              type="checkbox"
              id="manualOverride"
              checked={config.manualOverride}
              onChange={(e) => setConfig({ ...config, manualOverride: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            <label htmlFor="manualOverride" className="text-xs text-[var(--foreground)]">
              Qo‘lda kiritilgan kursni saqlash (CBU API sinxronini chetlab o‘tish)
            </label>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            Admin Humo/Uzcard karta raqami
          </label>
          <input
            type="text"
            value={config.adminCardNumber}
            onChange={(e) => setConfig({ ...config, adminCardNumber: e.target.value })}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
            Karta egasi ismi
          </label>
          <input
            type="text"
            value={config.adminCardName}
            onChange={(e) => setConfig({ ...config, adminCardName: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>
    </form>
  );
}
