'use client';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import type { InventoryRowState } from './useInventoryRow';
export function InventoryPriceCell({ state }: { state: InventoryRowState }) {
  const { listing, editing, savePrice, busy, price, setPrice, setEditing, currency, setCurrency, editable, setError, formatPrice, error, saved } = state;
  return (<td data-label="Narx" className="min-w-64 px-4 py-3">
        {editing ? (
          <form onSubmit={savePrice} className="flex flex-wrap items-center gap-1">
            <input
              aria-label={`${listing.title} narxi`}
              autoFocus
              type="number"
              min="0.01"
              step="0.01"
              max="999999999"
              required
              disabled={busy}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              className="catalog-input !h-8 !w-28 !px-2 font-sans !text-xs tabular-nums"
            />
            <select
              aria-label="Narx valyutasi"
              disabled={busy}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'UZS' | 'USD')}
              className="h-8 rounded border border-gray-300 bg-white px-1 font-sans text-xs"
            >
              <option>UZS</option>
              <option>USD</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              aria-label="Narxni saqlash"
              className="rounded border border-[var(--accent)] bg-[var(--accent)] p-1.5 text-white hover:bg-[var(--accent-hover)]"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(false)}
              aria-label="Tahrirni bekor qilish"
              className="p-1.5 text-gray-500"
            >
              <X size={15} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={!editable || busy}
            aria-label={`${listing.title} narxini tahrirlash`}
            onClick={() => {
              setPrice(String(listing.currency === 'USD' ? listing.priceUsd : listing.priceUzs));
              setCurrency(listing.currency);
              setEditing(true);
              setError('');
            }}
            className="group flex items-center gap-2 rounded border border-transparent px-1 py-1 text-left hover:border-gray-300 hover:bg-white disabled:opacity-50"
          >
            <span className="font-sans text-sm font-semibold tabular-nums">
              {formatPrice(listing.priceUzs, listing.priceUsd)}
            </span>
            {editable && <Pencil size={13} className="text-gray-400 group-hover:text-gray-800" />}
          </button>
        )}
        <p className="mt-1 font-sans text-[10px] tabular-nums text-gray-400">
          {listing.priceUzs.toLocaleString('uz-UZ')} UZS / {listing.priceUsd.toFixed(2)} USD
        </p>
        {error && (
          <p role="alert" className="mt-2 max-w-64 text-xs text-red-700">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="mt-1 text-[10px] text-emerald-700">
            {saved}
          </p>
        )}
      </td>);
}
