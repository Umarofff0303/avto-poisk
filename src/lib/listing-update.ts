import { Prisma } from '@prisma/client';
import { z } from 'zod';

export const ListingUpdateSchema = z.object({
  price: z.number().finite().positive().max(999_999_999),
  currency: z.enum(['UZS', 'USD']),
}).partial().extend({
  quantity: z.number().int().min(0).max(2147483647).optional(),
  status: z.enum(['ACTIVE', 'SOLD', 'DRAFT']).optional(),
  carModelIds: z.array(z.string().min(1)).min(1).optional(),
  deliveryAvailable: z.boolean().optional(),
  deliveryDetails: z.string().trim().max(160).nullable().optional(),
  updatedAt: z.iso.datetime(),
}).strict().refine(data => (data.price === undefined) === (data.currency === undefined), {
  message: 'Narx va valyutani birga yuboring',
}).refine(data => data.quantity !== undefined || data.price !== undefined || data.status !== undefined || data.deliveryAvailable !== undefined || data.deliveryDetails !== undefined || (data.carModelIds !== undefined && data.carModelIds.length > 0), {
  message: 'O‘zgartirish kiritilmagan',
});

export function isValidExchangeRate(rate: Prisma.Decimal): boolean {
  return rate.isFinite() && rate.greaterThan(0);
}

// Money stays decimal from conversion through persistence.
export function calculateListingPrices(price: number, currency: 'UZS' | 'USD', rate: Prisma.Decimal) {
  if (!isValidExchangeRate(rate)) throw new Error('Valyuta kursi aniqlanmadi');
  const amount = new Prisma.Decimal(price);
  return currency === 'USD'
    ? { priceUsd: amount.toDecimalPlaces(2), priceUzs: amount.mul(rate).toDecimalPlaces(0) }
    : { priceUzs: amount.toDecimalPlaces(0), priceUsd: amount.div(rate).toDecimalPlaces(2) };
}
