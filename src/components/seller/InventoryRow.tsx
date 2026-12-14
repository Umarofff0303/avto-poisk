'use client';
import { useInventoryRow, type SellerListing } from './useInventoryRow';
import { InventoryDetailCell } from './InventoryDetailCell';
import { InventoryPriceCell } from './InventoryPriceCell';
import { InventoryAvailabilityCells } from './InventoryAvailabilityCells';
export function InventoryRow({ listing, onUpdate }: { listing: SellerListing; onUpdate: (listing: SellerListing) => void }) {
  const state = useInventoryRow(listing, onUpdate);
  return <tr className="border-b border-gray-200 align-top last:border-b-0 hover:bg-gray-50/70"><InventoryDetailCell state={state} /><InventoryPriceCell state={state} /><InventoryAvailabilityCells state={state} /></tr>;
}
