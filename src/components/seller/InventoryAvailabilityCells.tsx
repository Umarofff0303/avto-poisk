'use client';
import { Loader2 } from 'lucide-react';
import type { InventoryRowState } from './useInventoryRow';
export function InventoryAvailabilityCells({ state }: { state: InventoryRowState }) {
  const { listing, isDraft, setSelectingModel, editable, busy, editing, patch } = state;
  return (<><td data-label="Mavjudlik" className="px-4 py-3">
        {isDraft ? (
          <button
            type="button"
            onClick={() => setSelectingModel(true)}
            className="inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            Model kerak
          </button>
        ) : (
          <button
            type="button"
            disabled={!editable || busy || editing}
            onClick={() => void patch({ status: listing.status === 'ACTIVE' ? 'SOLD' : 'ACTIVE' })}
            aria-label={`${listing.title}: ${
              listing.status === 'ACTIVE' ? 'Tugadi deb belgilash' : 'Bor deb belgilash'
            }`}
            className={`inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded border px-3 text-xs font-semibold disabled:opacity-50 ${
              listing.status === 'ACTIVE'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-gray-300 bg-gray-100 text-gray-600'
            }`}
          >
            {busy ? (
              <Loader2 size={13} className="animate-spin" />
            ) : listing.status === 'ACTIVE' ? (
              'Bor'
            ) : listing.status === 'SOLD' ? (
              'Tugadi'
            ) : (
              listing.status
            )}
          </button>
        )}
      </td>

      <td data-label="Yetkazib berish" className="px-4 py-3">
        <label className="flex h-8 items-center gap-2 text-xs text-gray-600">
          <input
            type="checkbox"
            disabled={!editable || busy || editing}
            checked={Boolean(listing.deliveryAvailable)}
            onChange={(e) => void patch({ deliveryAvailable: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          Viloyatlarga
        </label>
      </td></>);
}
