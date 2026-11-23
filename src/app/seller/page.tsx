import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/require-role';

export default async function SellerPage() {
  await requireRole(['SELLER', 'ADMIN'], '/seller', '/seller/register');
  redirect('/seller/listings');
}
