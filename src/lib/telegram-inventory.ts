import { InlineKeyboard } from 'grammy';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';
import { listingInclude, serializeListing } from '@/lib/listing-data';

export function sellerKeyboard(url: string) {
  return new InlineKeyboard()
    .webApp('🏪 Sotuvchi kabineti', url + '/seller').text('📦 Qoldiq', 'stock:0').row()
    .webApp('E’lonlar', url + '/seller/listings').webApp('➕ Yangi e’lon', url + '/seller/listings/new').row()
    .webApp('Mijoz so‘rovlari', url + '/seller/requests').webApp('Excel / CSV yuklash', url + '/seller/import').row()
    .webApp('Hamyon va to‘lovlar', url + '/seller/wallet').webApp('Do‘kon profili', url + '/seller/profile');
}

const pageSize = 5;
const owner = (telegramId: number) => ({ telegramId: BigInt(telegramId), role: 'SELLER' as const });

export async function inventoryPage(telegramId: number, page: number, url: string) {
  const user = await prisma.user.findUnique({ where: { telegramId: BigInt(telegramId) }, select: { id: true, role: true } });
  if (user?.role !== 'SELLER') return null;
  const where = { sellerId: user.id, seller: owner(telegramId), status: { in: ['ACTIVE', 'SOLD'] as ('ACTIVE' | 'SOLD')[] } };
  const items = await prisma.listing.findMany({
    where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: page * pageSize, take: pageSize + 1,
    select: { id: true, title: true, updatedAt: true, quantity: true, oemNumber: true },
  });
  const keyboard = new InlineKeyboard();
  const lines = ['📦 Mahsulot qoldig‘i', '0 dona bo‘lsa, e’lon katalogdan yashiriladi.'];
  items.slice(0, pageSize).forEach((item, i) => {
    const label = String(page * pageSize + i + 1);
    const stock = item.quantity === null ? 'Belgilanmagan' : item.quantity + ' dona';
    lines.push(label + '. ' + item.title + (item.oemNumber ? ' · ' + item.oemNumber : '') + ' — ' + stock);
    const key = ':' + page + ':' + item.updatedAt.getTime().toString(36) + ':' + item.id;
    if (item.quantity) keyboard.text('−1', 'stock:dec' + key);
    keyboard.text(label + ' · ' + stock, 'stock:' + page);
    if (item.quantity !== 2147483647) keyboard.text('+1', 'stock:inc' + key);
    keyboard.row();
  });
  if (!items.length) lines.push('Bu sahifada mahsulot yo‘q.');
  if (page) keyboard.text('‹ Oldingi', 'stock:' + (page - 1));
  keyboard.text('Yangilash', 'stock:' + page);
  if (items.length > pageSize) keyboard.text('Keyingi ›', 'stock:' + (page + 1));
  keyboard.row().webApp('E’lonlarni boshqarish', url + '/seller/listings');
  return { text: lines.join('\n\n'), keyboard };
}

export async function adjustStock(telegramId: number, id: string, version: string, delta: 1 | -1) {
  const updatedAt = new Date(parseInt(version, 36));
  if (!Number.isFinite(updatedAt.getTime())) return false;
  const updated = await prisma.$transaction(async tx => {
    const where = { id, updatedAt, seller: owner(telegramId) };
    const item = await tx.listing.findFirst({ where, select: { quantity: true, status: true } });
    if (!item || !['ACTIVE', 'SOLD'].includes(item.status)) return null;
    const quantity = (item.quantity ?? 0) + delta;
    if (quantity < 0 || quantity > 2147483647) return null;
    const result = await tx.listing.updateMany({
      where: { ...where, status: item.status, ...(item.status === 'SOLD' ? { compatibleModels: { some: {} } } : {}) },
      data: { quantity, status: quantity === 0 ? 'SOLD' : 'ACTIVE' },
    });
    if (!result.count) return null;
    return tx.listing.findUniqueOrThrow({ where: { id }, include: listingInclude });
  });
  if (!updated) return false;
  await indexListing(serializeListing(updated));
  return true;
}
