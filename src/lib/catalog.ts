import { PART_ZONES, type PartZoneId, getPartZoneCategoryAliases } from './part-zones';

export const CATALOG_CATEGORIES = PART_ZONES.filter(zone => zone.id !== 'oil_filters');
export type CatalogCategory = PartZoneId;

export const LISTING_CONDITIONS = {
  ORIGINAL: { label: 'YANGI (Original)', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  ANALOG: { label: 'YANGI (Analog / Dublikat)', tone: 'border-gray-200 bg-gray-100 text-gray-700' },
  USED: { label: 'ISHLANGAN (B/U)', tone: 'border-amber-200 bg-amber-50 text-amber-900' },
  NEW: { label: 'YANGI', tone: 'border-slate-200 bg-slate-50 text-slate-700' },
} as const;
export type ListingCondition = keyof typeof LISTING_CONDITIONS;

export const REGIONS = ['Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Farg‘ona', 'Andijon', 'Namangan', 'Buxoro', 'Qashqadaryo', 'Surxondaryo', 'Xorazm', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Qoraqalpog‘iston'];

export function getCatalogCategoryAliases(category: string | null): string[] {
  const legacy: Record<string, string> = { lights: 'electrics', suspension: 'chassis', filters: 'oil_filters' };
  return getPartZoneCategoryAliases(category ? legacy[category] || category : null);
}

export function sellerTelegramLink(seller: { telegramUsername?: string | null; phone?: string | null }, title: string, oem?: string | null) {
  const username = seller.telegramUsername?.replace(/^@/, '');
  const phone = seller.phone?.replace(/\D/g, '');
  const recipient = username && /^[a-zA-Z0-9_]{5,32}$/.test(username) ? username : phone ? `+${phone}` : null;
  if (!recipient) return null;
  const text = `Assalomu alaykum, AvtoPoisk’da ${title}${oem ? ` — ${oem}` : ''} ko‘rdim, bormi?`;
  return `https://t.me/${recipient}?text=${encodeURIComponent(text)}`;
}
