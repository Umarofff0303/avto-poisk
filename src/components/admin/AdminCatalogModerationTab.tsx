'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import type { ModerationListing } from './types';

interface AdminCatalogModerationTabProps {
  pendingListings: ModerationListing[];
  pendingApplicationsCount: number;
  activeSellersCount: number;
  pendingTopUpsCount: number;
}

/** Vehicle catalog model addition and listing moderation queue tab. */
export function AdminCatalogModerationTab({
  pendingListings,
  pendingApplicationsCount,
  activeSellersCount,
  pendingTopUpsCount,
}: AdminCatalogModerationTabProps) {
  const [newModelBrand, setNewModelBrand] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newModelVinPrefixes, setNewModelVinPrefixes] = useState('');
  const [catalogSaving, setCatalogSaving] = useState(false);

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

      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Modelni qo‘shib bo‘lmadi');

      setNewModelName('');
      setNewModelVinPrefixes('');
      toast.success('Yangi avtomobil modeli katalogga qo‘shildi!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Katalogga qo‘shishda xatolik');
    } finally {
      setCatalogSaving(false);
    }
  };

  const inputClass =
    'w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none';

  return (
    <div className="space-y-6">
      <section aria-label="Moderatsiya ko‘rsatkichlari" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ['Moderatsiya navbatida', pendingListings.length],
          ['Sotuvchi arizalari', pendingApplicationsCount],
          ['Faol sotuvchilar', activeSellersCount],
          ['Kutilayotgan to‘lovlar', pendingTopUpsCount],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border border-[var(--border)] bg-white p-4 shadow-sm">
            <p className="text-xs text-[var(--muted)]">{label}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--foreground)]">{value}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Add Car Model Form */}
        <form
          onSubmit={handleAddCarModel}
          className="space-y-4 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-[var(--foreground)]">
            Yangi Avtomobil Modeli Qo‘shish
          </h2>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
              Brend
            </label>
            <select
              value={newModelBrand}
              onChange={(e) => setNewModelBrand(e.target.value)}
              className={inputClass}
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
            <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
              Model nomi
            </label>
            <input
              type="text"
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
              placeholder="Masalan: Monza, Equinox, Song Plus"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--foreground)]">
              VIN Prefikslari (vergul bilan ajratilgan)
            </label>
            <input
              type="text"
              value={newModelVinPrefixes}
              onChange={(e) => setNewModelVinPrefixes(e.target.value)}
              placeholder="Masalan: XWB4, KL1S"
              className={`${inputClass} font-mono uppercase`}
            />
          </div>

          <button
            type="submit"
            disabled={catalogSaving}
            className="w-full rounded bg-[var(--accent)] py-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {catalogSaving ? 'Qo‘shilmoqda...' : 'Katalogga qo‘shish'}
          </button>
        </form>

        {/* Listings Moderation List */}
        <div className="space-y-4 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[var(--foreground)]">
            E&apos;lonlar moderatsiyasi
          </h2>

          <div className="space-y-2">
            {pendingListings.length > 0 ? (
              pendingListings.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded border border-slate-100 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[var(--foreground)]">
                      {item.title}
                    </div>
                    <div className="text-[var(--muted)]">
                      {item.sellerName} •{' '}
                      <span className="font-mono tabular-nums">
                        {new Intl.NumberFormat('uz-UZ').format(item.priceUzs)} so&apos;m
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 space-x-1.5">
                    <button
                      type="button"
                      onClick={() => toast.info(`E’lon (${item.id}) uchun alohida moderatsiya endpointi hali ulanmagan.`)}
                      className="rounded bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      Tasdiqlash
                    </button>
                    <button
                      type="button"
                      onClick={() => toast.info(`E’lon (${item.id}) uchun alohida moderatsiya endpointi hali ulanmagan.`)}
                      className="rounded bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
                    >
                      Rad etish
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-[var(--muted)]">
                Hozircha e&apos;lonlar ro‘yxati bo‘sh.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
