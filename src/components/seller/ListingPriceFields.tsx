'use client';

import { Input } from '@/components/ui/Input';
import type { NewListingForm } from './useNewListing';

export function ListingPriceFields({ form }: { form: NewListingForm }) {
  const { condition, setCondition, origin, setOrigin, currency, setCurrency, price, setPrice, deliveryAvailable, setDeliveryAvailable, deliveryDetails, setDeliveryDetails } = form;
  return <div className="space-y-4">
        {/* Condition & Price */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Holati
            </label>
            <select
              aria-label="Holati"
              value={condition}
              onChange={(e) => setCondition(e.target.value as 'NEW' | 'USED')}
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            >
              <option value="NEW">Yangi</option>
              <option value="USED">Ishlatilgan (B/U)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Kelib chiqishi</label>
            <select aria-label="Kelib chiqishi" value={origin} onChange={(e) => setOrigin(e.target.value as 'ORIGINAL' | 'ANALOG' | '')}
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none">
              <option value="">Ko‘rsatilmagan</option><option value="ORIGINAL">Original</option><option value="ANALOG">Analog</option>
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
          <label className="text-xs font-bold text-slate-700">Qoldiq (dona)
            <Input className="mt-1" type="number" inputMode="numeric" min={1} max={2147483647} required
              value={form.quantity} onChange={event => form.setQuantity(event.target.value)} />
          </label>
        </div>

        <div className="rounded border border-[var(--border)] bg-white p-4">
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={deliveryAvailable} onChange={e => setDeliveryAvailable(e.target.checked)} className="accent-[var(--accent)]" />Viloyatlarga yetkazib berish bor</label>
          {deliveryAvailable && <label className="mt-3 block text-xs text-slate-600">Yetkazib berish usuli<input value={deliveryDetails} onChange={e => setDeliveryDetails(e.target.value)} maxLength={160} placeholder="Masalan: BTS yoki pochta orqali" className="catalog-input mt-1" /></label>}
        </div>
  </div>;
}
