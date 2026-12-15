'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Check, Minus, Plus, Truck, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { InventoryRowState } from './useInventoryRow';

function QuantityControl({ state }: { state: InventoryRowState }) {
  const { listing, editable, busy, editing, patch, isDraft } = state;
  const [draft, setDraft] = useState<string | null>(null);
  const count = listing.quantity;
  const locked = !editable || busy || editing;
  const value = draft ?? String(count ?? '');
  const changed = draft !== null && value !== String(count ?? '');
  const valid = value !== '' && Number(value) <= 2147483647;
  const status = !editable ? 'Tahrirlash yopiq' : isDraft ? 'Qoralama' : count === 0 ? 'Tugadi' :
    count == null ? 'Soni kiritilmagan' : 'Sotuvda';

  return <form className="grid justify-items-center gap-1" onSubmit={event => {
    event.preventDefault();
    if (changed && valid && !locked) void patch({ quantity: Number(value) });
  }}>
    <div className="stock-step flex w-fit items-center overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-blue-600">
      <Button variant="ghost" className="w-11 rounded-none px-0 text-gray-700" aria-label="Bir dona kamaytirish"
        disabled={locked || changed || !count} onClick={() => void patch({ quantity: Number(count) - 1 })}>
        <Minus size={16}/>
      </Button>
      <Input aria-label="Qoldiq (dona)" inputMode="numeric" className="w-14 border-0 px-0 text-center font-medium tabular-nums focus-visible:outline-none"
        disabled={locked} value={value} placeholder="—" maxLength={10}
        onKeyDown={e => { if (e.key === 'Escape') setDraft(null); }}
        onChange={e => { if (/^\d*$/.test(e.target.value)) setDraft(e.target.value); }}/>
      <Button variant="ghost" className="w-11 rounded-none px-0 text-gray-700" aria-label="Bir dona oshirish"
        disabled={locked || changed || count === 2147483647} onClick={() => void patch({ quantity: (count ?? 0) + 1 })}>
        <Plus size={16}/>
      </Button>
    </div>
    {changed ? <div className="mt-2 flex gap-1">
      <Button type="submit" size="sm" disabled={locked || !valid}><Check size={15}/>Saqlash</Button>
      <Button variant="ghost" aria-label="Bekor qilish" onClick={() => setDraft(null)}><X size={16}/></Button>
    </div> : <span className={count === 0 ? 'text-xs text-amber-800' : count && !isDraft && editable ? 'text-xs text-emerald-700' : 'text-xs text-gray-500'}>{status}</span>}
    {changed && Number(value) === 0 && valid && !isDraft && <p className="text-center text-xs text-amber-800">E’lon katalogdan yashiriladi</p>}
    {changed && !valid && <p role="alert" className="text-xs text-red-700">0–2 147 483 647 dona kiriting.</p>}
  </form>;
}

function DeleteListing({ state }: { state: InventoryRowState }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>
      <Button variant="ghost" disabled={state.busy} aria-label="E’lonni o‘chirish" className="w-11 px-0 hover:bg-red-50 hover:text-red-700">
        <Trash2 size={17}/>
      </Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30"/>
      <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-md -translate-y-1/2 rounded-xl bg-white p-6">
        <Dialog.Title className="text-lg font-semibold">E’lon o‘chirilsinmi?</Dialog.Title>
        <Dialog.Description className="mt-3 break-words text-sm text-slate-600">
          «{state.listing.title}» butunlay o‘chadi. Bu amalni qaytarib bo‘lmaydi.
        </Dialog.Description>
        <div className="mt-6 flex justify-end gap-2">
          <Dialog.Close asChild><Button variant="secondary">Bekor qilish</Button></Dialog.Close>
          <Dialog.Close asChild><Button variant="danger" onClick={state.remove}>O‘chirish</Button></Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function InventoryAvailabilityCells({ state }: { state: InventoryRowState }) {
  const { listing, editable, busy, editing, patch } = state;
  return <>
      <td data-label="Qoldiq (dona)" className="px-4 py-3">
        <QuantityControl key={listing.updatedAt} state={state}/>
      </td>
      <td data-label="Yetkazib berish" className="px-4 py-3">
        <Button variant="ghost" aria-pressed={Boolean(listing.deliveryAvailable)}
          aria-label="Viloyatlarga yetkazib berish" title={listing.deliveryAvailable ? 'Yetkazib berish yoqilgan' : 'Yetkazib berish o‘chirilgan'}
          className="gap-2 px-2 text-xs font-medium text-gray-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-700"
          disabled={!editable || busy || editing} onClick={() => void patch({ deliveryAvailable: !listing.deliveryAvailable })}>
          <Truck size={17}/><span>{listing.deliveryAvailable ? 'Bor' : 'Yo‘q'}</span>
        </Button>
      </td>
      <td data-label="Amal" className="px-4 py-3"><DeleteListing state={state}/></td>
    </>;
}
