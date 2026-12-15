'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { InventoryRowState } from './useInventoryRow';
export function InventoryPriceCell({ state }: { state: InventoryRowState }) {
  const { listing, editing, savePrice, busy, price, setPrice, setEditing, currency, setCurrency, editable, setError, formatPrice, error, saved } = state;
  return <td data-label="Narx" className="px-4 py-3">
    <Dialog.Root open={editing} onOpenChange={open => {
      if (busy) return;
      if (open) {
        setPrice(String(listing.currency === 'USD' ? listing.priceUsd : listing.priceUzs));
        setCurrency(listing.currency);
      }
      setError('');
      setEditing(open);
    }}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" disabled={!editable || busy} aria-label={listing.title + ' narxini tahrirlash'}
          className="group gap-2 px-0 text-left font-semibold tabular-nums text-gray-900 hover:bg-transparent hover:text-blue-700">
          {formatPrice(listing.priceUzs, listing.priceUsd)}
          {editable && <Pencil size={14} className="shrink-0 text-gray-500 group-hover:text-blue-700"/>}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/30"/>
        <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-dvh max-w-sm -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 text-gray-900">
          <Dialog.Title className="text-lg font-semibold">Narxni tahrirlash</Dialog.Title>
          <Dialog.Description className="mt-1 break-words text-sm text-gray-600">{listing.title}</Dialog.Description>
          <form onSubmit={savePrice} className="mt-6 space-y-4">
            <div className="flex items-end gap-2 text-sm font-medium">
              <label className="min-w-0 flex-1">Narx
                <Input type="number" aria-label={listing.title + ' narxi'} inputMode="decimal" min="0.01" max="999999999" step="0.01" required
                  disabled={busy} value={price} onChange={e => setPrice(e.target.value)} className="mt-2 tabular-nums"/>
              </label>
              <label>Valyuta
                <select aria-label="Narx valyutasi" disabled={busy} value={currency} onChange={e => setCurrency(e.target.value === 'USD' ? 'USD' : 'UZS')}
                  className="mt-2 block h-11 rounded-lg border border-gray-200 bg-white px-3">
                  <option>UZS</option><option>USD</option>
                </select>
              </label>
            </div>
            <p className="text-xs tabular-nums text-gray-600">Joriy narx · {listing.priceUzs.toLocaleString('fr-FR')} UZS / {listing.priceUsd.toFixed(2)} USD</p>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild><Button variant="secondary" disabled={busy}>Bekor qilish</Button></Dialog.Close>
              <Button type="submit" disabled={busy} className="bg-blue-700 hover:bg-blue-800">{busy ? 'Saqlanmoqda…' : 'Saqlash'}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {!editing && error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    {saved && <p role="status" className="text-xs text-emerald-700">{saved}</p>}
  </td>;
}
