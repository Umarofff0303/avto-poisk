import React from 'react';
import { requireRole } from '@/lib/require-role';
import { SellerDashboard } from '@/components/seller/SellerDashboard';

export default async function SellerPage() {
  await requireRole(['SELLER', 'ADMIN'], '/seller', '/seller/register');
  return <SellerDashboard />;
}
