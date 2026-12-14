'use client';

import type { NewListingForm } from './useNewListing';

export function ListingPriceFields({ form }: { form: NewListingForm }) {
  const { condition, setCondition, currency, setCurrency, price, setPrice, deliveryAvailable, setDeliveryAvailable, deliveryDetails, setDeliveryDetails } = form;
  return <div className="space-y-4">
        {/* Condition & Price */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Holati
            </label>
            <select
              aria-label="Holati"
              value={condition}
              onChange={(e) => setCondition(e.target.value as 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG')}
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            >
              <option value="NEW">Yangi</option>
              <option value="USED">Ishlatilgan (B/U)</option>
              <option value="ORIGINAL">Original GM/OEM</option>
              <option value="ANALOG">Analog / Dublikat</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Valyuta
            </label>
            <select
              aria-label="Valyuta"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'UZS' | 'USD')}
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            >
              <option value="UZS">UZS (So&apos;m)</option>
              <option value="USD">USD (Dollar $)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Narx (<span className="font-sans">{currency}</span>) *
            </label>
            <input
              type="text"
              aria-label="Narx"
              value={price}
              onChange={(e) => {
                const next = e.target.value.replace(/\s/g, '').replace(',', '.');
                if (/^\d*(\.\d{0,2})?$/.test(next)) setPrice(next);
              }}
              placeholder="Masalan: 120 000"
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 font-sans text-sm font-bold tabular-nums text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="rounded border border-[var(--border)] bg-white p-4">
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={deliveryAvailable} onChange={e => setDeliveryAvailable(e.target.checked)} className="accent-[var(--accent)]" />Viloyatlarga yetkazib berish bor</label>
          {deliveryAvailable && <label className="mt-3 block text-xs text-slate-600">Yetkazib berish usuli<input value={deliveryDetails} onChange={e => setDeliveryDetails(e.target.value)} maxLength={160} placeholder="Masalan: BTS yoki pochta orqali" className="catalog-input mt-1" /></label>}
        </div>
  </div>;
}
