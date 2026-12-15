'use client';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCurrency } from '@/context/CurrencyContext';
import type { ListingItem } from '@/components/listings/ListingCard';
import type { CarModelOption } from '@/components/search/CarModelPicker';
export interface SellerListing extends ListingItem { quantity: number | null; currency: 'UZS' | 'USD'; status: string; updatedAt: string; carBrands?: string[] }
export function useInventoryRow(listing: SellerListing, onUpdate: (listing: SellerListing) => void, onDelete: () => void) {
  const { formatPrice } = useCurrency();
  const [editing, setEditing] = useState(false);
  const [selectingModel, setSelectingModel] = useState(false);
  const [selectedModels, setSelectedModels] = useState<CarModelOption[]>([]);
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'UZS' | 'USD'>(listing.currency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const editable = listing.status === 'ACTIVE' || listing.status === 'SOLD' || listing.status === 'DRAFT';
  const isDraft = listing.status === 'DRAFT';

  const patch = async (change: {
    quantity?: number;
    price?: number;
    currency?: 'UZS' | 'USD';
    status?: 'ACTIVE' | 'SOLD' | 'DRAFT';
    carModelIds?: string[];
    deliveryAvailable?: boolean;
  }) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch(`/api/seller/listings/${listing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...change, updatedAt: listing.updatedAt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Saqlashda xatolik.');
      onUpdate(data.listing);
      setEditing(false);
      setSelectingModel(false);
      setSaved(data.searchSyncPending ? 'Saqlandi. Qidiruv yangilanishi navbatda.' : 'Saqlandi');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Saqlab bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({ updatedAt: listing.updatedAt });
      const response = await fetch('/api/seller/listings/' + listing.id + '?' + params, { method: 'DELETE' });
      if (!response.ok) throw new Error((await response.json()).message);
      toast.success('E’lon o‘chirildi');
      onDelete();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'O‘chirib bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  };

  const savePrice = (event: FormEvent) => {
    event.preventDefault();
    if (!price.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      setError('Musbat narx kiriting.');
      return;
    }
    void patch({ price: Number(price), currency });
  };

  const activateWithModel = () => {
    if (!selectedModels[0]) {
      setError('Iltimos, avval avtomobil modelini tanlang.');
      return;
    }
    void patch({ carModelIds: [selectedModels[0].id], status: 'ACTIVE' });
  };

  return { remove, listing, formatPrice, editing, setEditing, selectingModel, setSelectingModel, selectedModels, setSelectedModels, price, setPrice, currency, setCurrency, busy, error, setError, saved, editable, isDraft, patch, savePrice, activateWithModel };
}
export type InventoryRowState = ReturnType<typeof useInventoryRow>;
