'use client';
import { useInventoryRow, type SellerListing } from './useInventoryRow';
import { InventoryDetailCell } from './InventoryDetailCell';
import { InventoryPriceCell } from './InventoryPriceCell';
import { InventoryAvailabilityCells } from './InventoryAvailabilityCells';
export function InventoryRow({ listing, onUpdate, onDelete }: { listing: SellerListing; onDelete: () => void; onUpdate: (listing: SellerListing) => void }) {
  const state = useInventoryRow(listing, onUpdate, onDelete);
  return <tr className="border-b border-gray-200 align-middle last:border-b-0 hover:bg-gray-50/70"><InventoryDetailCell state={state} /><InventoryPriceCell state={state} /><InventoryAvailabilityCells state={state} /></tr>;
}
