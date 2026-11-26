import { PART_ZONES, type PartZoneId, getPartZoneCategoryAliases } from './part-zones';

export const CATALOG_CATEGORIES = PART_ZONES.filter(zone => zone.id !== 'oil_filters');
export type CatalogCategory = PartZoneId;

export const LISTING_CONDITIONS = {
  ORIGINAL: { label: 'YANGI (Original)', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  ANALOG: { label: 'YANGI (Analog / Dublikat)', tone: 'border-slate-200 bg-slate-100 text-slate-700' },
  USED: { label: 'ISHLATILGAN (B/U)', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  NEW: { label: 'YANGI', tone: 'border-blue-200 bg-[#EEF6FF] text-[#1F6FD0]' },
} as const;
export type ListingCondition = keyof typeof LISTING_CONDITIONS;

export const REGIONS = ['Toshkent shahar', 'Toshkent viloyati', 'Samarqand', 'Farg‘ona', 'Andijon', 'Namangan', 'Buxoro', 'Qashqadaryo', 'Surxondaryo', 'Xorazm', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Qoraqalpog‘iston'];

export function getCatalogCategoryAliases(category: string | null): string[] {
  const legacy: Record<string, string> = { lights: 'electrics', suspension: 'chassis', filters: 'oil_filters' };
  return getPartZoneCategoryAliases(category ? legacy[category] || category : null);
}

export function sellerTelegramLink(
  seller: { telegramUsername?: string | null; phone?: string | null },
  title: string,
  oem?: string | null,
  priceText?: string | null
) {
  const username = seller.telegramUsername?.replace(/^@/, '');
  const phone = seller.phone?.replace(/\D/g, '');
  const recipient = username && /^[a-zA-Z0-9_]{5,32}$/.test(username) ? username : phone ? `+${phone}` : null;
  if (!recipient) return null;

  if (priceText !== undefined) {
    const cleanPrice = priceText && priceText !== 'Kelishiladi' && priceText !== '--' ? priceText : null;
    const details = cleanPrice ? `${title} - ${cleanPrice}` : title;
    const oemNote = oem ? ` (OEM: ${oem})` : '';
    const text = `Assalomu alaykum! AvtoPoisk’da [${details}${oemNote}] e’loningizni ko‘rdim, bormi?`;
    return `https://t.me/${recipient}?text=${encodeURIComponent(text)}`;
  }

  const text = `Assalomu alaykum, AvtoPoisk’da ${title}${oem ? ` — ${oem}` : ''} ko‘rdim, bormi?`;
  return `https://t.me/${recipient}?text=${encodeURIComponent(text)}`;
}
