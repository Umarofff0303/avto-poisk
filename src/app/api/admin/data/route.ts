import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const TableSchema = z.enum([
  'overview', 'users', 'listings', 'requests', 'offers', 'sellerApplications',
  'topUps', 'walletTransactions', 'brands', 'catalog', 'reviews', 'systemConfig',
]);

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const params = req.nextUrl.searchParams;
    const tableResult = TableSchema.safeParse(params.get('table') || 'overview');
    if (!tableResult.success) return NextResponse.json({ error: 'Jadval turi topilmadi' }, { status: 400 });
    const page = Math.max(1, Math.min(100000, Number(params.get('page')) || 1));
    const pageSize = Math.max(1, Math.min(100, Number(params.get('pageSize')) || 25));
    const search = (params.get('q') || '').trim();
    const requestedStatus = params.get('status') || '';
    const skip = (page - 1) * pageSize;

    if (tableResult.data === 'overview') {
      const [users, listings, requests, offers, sellerApplications, topUps, walletTransactions, brands, models, reviews, systemConfig] = await Promise.all([
        prisma.user.count(), prisma.listing.count(), prisma.partRequest.count(), prisma.requestOffer.count(),
        prisma.sellerApplication.count(), prisma.topUpRequest.count(), prisma.walletTransaction.count(),
        prisma.carBrand.count(), prisma.carModel.count(), prisma.sellerReview.count(), prisma.systemConfig.count(),
      ]);
      return NextResponse.json({ totals: { users, listings, requests, offers, sellerApplications, topUps, walletTransactions, brands, models, reviews, systemConfig } });
    }

    const pagination = { skip, take: pageSize, orderBy: { createdAt: 'desc' as const } };
    let items: unknown[] = [];
    let total = 0;

    switch (tableResult.data) {
      case 'users': {
        const [rows, count] = await Promise.all([
          prisma.user.findMany({ ...pagination, select: { id: true, name: true, email: true, role: true, phone: true, region: true, storeName: true, contractNumber: true, specializationBrands: true, walletBalance: true, freeQuotaUsed: true, isVerified: true, createdAt: true } }),
          prisma.user.count(),
        ]);
        items = rows.map(row => ({ ...row, walletBalance: Number(row.walletBalance) })); total = count; break;
      }
      case 'listings': {
        const statuses = ['ACTIVE', 'DRAFT', 'SOLD', 'REJECTED', 'INACTIVE'] as const;
        const status = statuses.find((value) => value === requestedStatus);
        const where = {
          ...(search ? { OR: [
            { title: { contains: search, mode: 'insensitive' as const } },
            { seller: { name: { contains: search, mode: 'insensitive' as const } } },
            { seller: { storeName: { contains: search, mode: 'insensitive' as const } } },
            { category: { contains: search, mode: 'insensitive' as const } },
          ] } : {}),
          ...(status ? { status } : {}),
        };
        const [rows, count] = await Promise.all([
          prisma.listing.findMany({ where, ...pagination, select: { id: true, title: true, oemNumber: true, category: true, condition: true, priceUzs: true, priceUsd: true, status: true, deliveryAvailable: true, createdAt: true, seller: { select: { id: true, name: true, email: true } }, compatibleModels: { select: { carModel: { select: { name: true, brand: { select: { name: true } } } } } } } }),
          prisma.listing.count({ where }),
        ]);
        items = rows.map(row => ({ id: row.id, title: row.title, oemNumber: row.oemNumber, category: row.category, condition: row.condition, priceUzs: Number(row.priceUzs), priceUsd: Number(row.priceUsd), status: row.status, delivery: row.deliveryAvailable, seller: row.seller.name || row.seller.email, compatibleCars: row.compatibleModels.map(item => `${item.carModel.brand.name} ${item.carModel.name}`).join(', '), createdAt: row.createdAt })); total = count; break;
      }
      case 'requests': {
        const statuses = ['OPEN', 'CLOSED', 'FULFILLED', 'EXPIRED'] as const;
        const status = statuses.find((value) => value === requestedStatus);
        const where = {
          ...(search ? { OR: [
            { partName: { contains: search, mode: 'insensitive' as const } },
            { carModelName: { contains: search, mode: 'insensitive' as const } },
            { region: { contains: search, mode: 'insensitive' as const } },
            { buyerPhone: { contains: search } },
          ] } : {}),
          ...(status ? { status } : {}),
        };
        const [rows, count] = await Promise.all([
          prisma.partRequest.findMany({ where, ...pagination, select: { id: true, buyerPhone: true, partName: true, carModelName: true, year: true, vinCode: true, description: true, condition: true, region: true, status: true, createdAt: true, buyer: { select: { name: true, email: true } }, carModel: { select: { name: true, brand: { select: { name: true } } } }, _count: { select: { offers: true } } } }),
          prisma.partRequest.count({ where }),
        ]);
        items = rows.map(row => ({ id: row.id, buyer: row.buyer?.name || row.buyer?.email || 'Mehmon', buyerPhone: row.buyerPhone, partName: row.partName, car: row.carModel ? `${row.carModel.brand.name} ${row.carModel.name}` : row.carModelName, year: row.year, vinCode: row.vinCode, description: row.description, condition: row.condition, region: row.region, status: row.status, offers: row._count.offers, createdAt: row.createdAt })); total = count; break;
      }
      case 'offers': {
        const [rows, count] = await Promise.all([
          prisma.requestOffer.findMany({ ...pagination, select: { id: true, priceUzs: true, priceUsd: true, condition: true, comment: true, deliveryDays: true, isAccepted: true, createdAt: true, seller: { select: { name: true, email: true } }, request: { select: { id: true, partName: true, status: true } } } }),
          prisma.requestOffer.count(),
        ]);
        items = rows.map(row => ({ id: row.id, requestId: row.request.id, partName: row.request.partName, requestStatus: row.request.status, seller: row.seller.name || row.seller.email, priceUzs: Number(row.priceUzs), priceUsd: Number(row.priceUsd), condition: row.condition, comment: row.comment, deliveryDays: row.deliveryDays, isAccepted: row.isAccepted, createdAt: row.createdAt })); total = count; break;
      }
      case 'sellerApplications': {
        const [rows, count] = await Promise.all([
          prisma.sellerApplication.findMany({ ...pagination, select: { id: true, storeName: true, phone: true, innOrTaxId: true, address: true, region: true, specializationBrands: true, notes: true, status: true, rejectionReason: true, createdAt: true, reviewedAt: true, user: { select: { name: true, email: true, role: true } } } }),
          prisma.sellerApplication.count(),
        ]);
        items = rows.map(row => ({ id: row.id, storeName: row.storeName, applicant: row.user.name || row.user.email, phone: row.phone, innOrTaxId: row.innOrTaxId, address: row.address, region: row.region, brands: row.specializationBrands.join(', '), notes: row.notes, status: row.status, rejectionReason: row.rejectionReason, accountRole: row.user.role, createdAt: row.createdAt, reviewedAt: row.reviewedAt })); total = count; break;
      }
      case 'topUps': {
        const [rows, count] = await Promise.all([
          prisma.topUpRequest.findMany({ ...pagination, select: { id: true, amount: true, receiptImage: true, transactionRef: true, status: true, adminNotes: true, reviewedAt: true, createdAt: true, seller: { select: { name: true, email: true, phone: true } } } }),
          prisma.topUpRequest.count(),
        ]);
        items = rows.map(row => ({ id: row.id, seller: row.seller.name || row.seller.email, phone: row.seller.phone, amountUzs: Number(row.amount), receiptImage: row.receiptImage, transactionRef: row.transactionRef, status: row.status, adminNotes: row.adminNotes, createdAt: row.createdAt, reviewedAt: row.reviewedAt })); total = count; break;
      }
      case 'walletTransactions': {
        const statuses = ['COMPLETED', 'PENDING', 'REJECTED'] as const;
        const status = statuses.find((value) => value === requestedStatus);
        const where = {
          ...(search ? { OR: [
            { description: { contains: search, mode: 'insensitive' as const } },
            { referenceId: { contains: search } },
            { user: { name: { contains: search, mode: 'insensitive' as const } } },
            { user: { email: { contains: search, mode: 'insensitive' as const } } },
          ] } : {}),
          ...(status ? { status } : {}),
        };
        const [rows, count] = await Promise.all([
          prisma.walletTransaction.findMany({ where, ...pagination, select: { id: true, amount: true, type: true, status: true, balanceAfter: true, topUpRequestId: true, referenceId: true, description: true, createdAt: true, user: { select: { name: true, email: true } } } }),
          prisma.walletTransaction.count({ where }),
        ]);
        items = rows.map(row => ({ id: row.id, user: row.user.name || row.user.email, amountUzs: Number(row.amount), type: row.type, status: row.status, balanceAfterUzs: row.balanceAfter === null ? null : Number(row.balanceAfter), topUpRequestId: row.topUpRequestId, referenceId: row.referenceId, description: row.description, createdAt: row.createdAt })); total = count; break;
      }
      case 'catalog': {
        const [rows, count] = await Promise.all([
          prisma.carModel.findMany({ skip, take: pageSize, orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }], select: { id: true, name: true, slug: true, years: true, vinPrefixes: true, brand: { select: { name: true, slug: true } } } }),
          prisma.carModel.count(),
        ]);
        items = rows.map(row => ({ id: row.id, brand: row.brand.name, brandSlug: row.brand.slug, model: row.name, slug: row.slug, years: row.years.join(', '), vinPrefixes: row.vinPrefixes.join(', ') })); total = count; break;
      }
      case 'brands': {
        const [rows, count] = await Promise.all([
          prisma.carBrand.findMany({ skip, take: pageSize, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, _count: { select: { models: true } } } }),
          prisma.carBrand.count(),
        ]);
        items = rows.map(row => ({ id: row.id, brand: row.name, slug: row.slug, modelCount: row._count.models })); total = count; break;
      }
      case 'reviews': {
        const [rows, count] = await Promise.all([
          prisma.sellerReview.findMany({ ...pagination, select: { id: true, rating: true, comment: true, buyerName: true, requestId: true, createdAt: true, seller: { select: { name: true, email: true } }, buyer: { select: { name: true, email: true } } } }),
          prisma.sellerReview.count(),
        ]);
        items = rows.map(row => ({ id: row.id, seller: row.seller.name || row.seller.email, buyer: row.buyerName || row.buyer?.name || row.buyer?.email, rating: row.rating, comment: row.comment, requestId: row.requestId, createdAt: row.createdAt })); total = count; break;
      }
      case 'systemConfig': {
        const [rows, count] = await Promise.all([
          prisma.systemConfig.findMany({ skip, take: pageSize, orderBy: { updatedAt: 'desc' }, select: { id: true, freeListingLimit: true, chargeMode: true, fixedFeeAmount: true, percentageRate: true, usdToUzsRate: true, rateUpdatedAt: true, manualOverride: true, adminCardNumber: true, adminCardName: true, supportTelegram: true, updatedAt: true } }),
          prisma.systemConfig.count(),
        ]);
        items = rows.map(row => ({
          ...row,
          fixedFeeAmount: Number(row.fixedFeeAmount),
          percentageRate: Number(row.percentageRate),
          usdToUzsRate: Number(row.usdToUzsRate),
          adminCardNumber: `•••• •••• •••• ${row.adminCardNumber.replace(/\D/g, '').slice(-4)}`,
          adminCardName: 'Yashirilgan',
        })); total = count; break;
      }
    }

    return NextResponse.json({ table: tableResult.data, page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)), items });
  } catch (error) {
    console.error('[AdminData GET Error]:', error);
    return NextResponse.json({ error: 'Loyiha ma’lumotlarini yuklashda xatolik' }, { status: 500 });
  }
}
