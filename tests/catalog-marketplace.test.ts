import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { CATALOG_CATEGORIES, getCatalogCategoryAliases, LISTING_CONDITIONS, sellerTelegramLink } from '@/lib/catalog';
import { calculateListingPrices, ListingUpdateSchema } from '@/lib/listing-update';

const updatedAt = '2026-11-17T10:00:00.000Z';
describe('Marketplace catalog contracts', () => {
  it('exposes seven real category filters including suspension and service parts', () => {
    expect(CATALOG_CATEGORIES).toHaveLength(7);
    expect(getCatalogCategoryAliases('chassis')).toContain('Suspension');
    expect(getCatalogCategoryAliases('oil_filters')).toContain('Filter');
    expect(getCatalogCategoryAliases('electrics')).toContain('Fara');
    expect(getCatalogCategoryAliases('all')).toEqual([]);
  });
  it('does not imply that an unspecified NEW part is original', () => {
    expect(LISTING_CONDITIONS.NEW.label).toBe('YANGI');
    expect(LISTING_CONDITIONS.ORIGINAL.label).toContain('Original');
    expect(LISTING_CONDITIONS.ANALOG.label).toContain('Dublikat');
  });
  it('opens the actual seller with an encoded part/OEM draft', () => {
    const url = new URL(sellerTelegramLink({ telegramUsername: '@seller_parts' }, 'Fara & optika', '96839015')!);
    expect(url.pathname).toBe('/seller_parts');
    expect(url.searchParams.get('text')).toBe('Assalomu alaykum, AvtoPoisk’da Fara & optika — 96839015 ko‘rdim, bormi?');
    expect(sellerTelegramLink({}, 'Fara')).toBeNull();
    expect(sellerTelegramLink({ phone: '+998 90 123 45 67' }, 'Fara')).toContain('https://t.me/+998901234567?text=');
  });
});
describe('Inline listing edits', () => {
  it('converts decimal USD/UZS using the current system rate', () => {
    const usd = calculateListingPrices(12.35, 'USD', new Prisma.Decimal('12800'));
    expect(usd.priceUsd.toString()).toBe('12.35');
    expect(usd.priceUzs.toString()).toBe('158080');
    const uzs = calculateListingPrices(100000, 'UZS', new Prisma.Decimal('12800'));
    expect(uzs.priceUsd.toString()).toBe('7.81');
    expect(uzs.priceUzs.toString()).toBe('100000');
  });
  it('rejects missing rates rather than silently inventing a price', () => {
    expect(() => calculateListingPrices(10, 'USD', new Prisma.Decimal(0))).toThrow();
  });
  it.each([
    { price: -1, currency: 'USD', updatedAt },
    { price: 0, currency: 'UZS', updatedAt },
    { price: 25, updatedAt },
    { status: 'REJECTED', updatedAt },
    { status: 'ACTIVE' },
    { status: 'ACTIVE', sellerId: 'someone-else', updatedAt },
    { updatedAt },
  ])('rejects invalid or unauthorized fields: %j', input => {
    expect(ListingUpdateSchema.safeParse(input).success).toBe(false);
  });
  it('accepts an independent stock toggle or delivery change', () => {
    expect(ListingUpdateSchema.parse({ status: 'SOLD', updatedAt }).status).toBe('SOLD');
    expect(ListingUpdateSchema.parse({ deliveryAvailable: false, updatedAt }).deliveryAvailable).toBe(false);
  });
});
