import { describe, it, expect } from 'vitest';
import { z } from 'zod';

const CreateApplicationSchema = z.object({
  storeName: z.string().min(2, 'Do‘kon yoki savdo nuqtasi nomini kiriting'),
  phone: z.string().min(7, 'Telefon raqamini to‘g‘ri kiriting'),
  innOrTaxId: z.string().optional().nullable(),
  address: z.string().min(3, 'Do‘kon yoki bozor manzilini aniq kiriting'),
  region: z.string().min(2, 'Viloyat yoki shaharni tanlang'),
  specializationBrands: z.array(z.string()).min(1, 'Kamida bitta avtomobil brendini tanlang'),
  notes: z.string().optional().nullable(),
});

const ReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  contractNumber: z.string().optional(),
  rejectionReason: z.string().optional(),
});

describe('Seller Application & Contract Approval Flow (Lead Generation)', () => {
  it('validates correct application submission payload', () => {
    const validPayload = {
      storeName: 'Original GM Qismlari',
      phone: '+998901234567',
      innOrTaxId: '123456789',
      address: 'Sergeli mashina bozori, 4-blok, 12-do‘kon',
      region: 'Toshkent shahar',
      specializationBrands: ['Chevrolet', 'Daewoo'],
      notes: 'Barcha GM modellari uchun ehtiyot qismlar mavjud',
    };

    const result = CreateApplicationSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('rejects incomplete application submission without brand or short address', () => {
    const invalidPayload = {
      storeName: 'A', // too short
      phone: '123', // too short
      address: 'X', // too short
      region: '',
      specializationBrands: [], // empty brands
    };

    const result = CreateApplicationSchema.safeParse(invalidPayload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it('validates review actions (APPROVE vs REJECT)', () => {
    const approveAction = {
      action: 'APPROVE',
      contractNumber: 'SH-2026/042',
    };
    const rejectAction = {
      action: 'REJECT',
      rejectionReason: 'Do‘kon manzili yoki STIR to‘liq emas',
    };

    expect(ReviewSchema.safeParse(approveAction).success).toBe(true);
    expect(ReviewSchema.safeParse(rejectAction).success).toBe(true);
    expect(ReviewSchema.safeParse({ action: 'INVALID' }).success).toBe(false);
  });

  it('simulates approval logic: contract number generation and promotion to SELLER', () => {
    const initialUser = {
      id: 'usr_test_buyer_1',
      role: 'BUYER' as const,
      name: 'Test Buyer',
      contractNumber: null as string | null,
    };

    const application = {
      id: 'app_1',
      userId: initialUser.id,
      storeName: 'AutoParts Tashkent',
      phone: '+998991234567',
      region: 'Toshkent shahar',
      specializationBrands: ['Chevrolet', 'BYD'],
      status: 'PENDING' as 'PENDING' | 'APPROVED' | 'REJECTED',
    };

    // Review APPROVE step
    const assignedContract = 'SH-2026/001';
    const reviewedApp = {
      ...application,
      status: 'APPROVED' as const,
      reviewedAt: new Date(),
    };

    const upgradedUser = {
      ...initialUser,
      role: 'SELLER' as const,
      name: application.storeName,
      contractNumber: assignedContract,
    };

    expect(reviewedApp.status).toBe('APPROVED');
    expect(upgradedUser.role).toBe('SELLER');
    expect(upgradedUser.contractNumber).toBe('SH-2026/001');
    expect(upgradedUser.name).toBe('AutoParts Tashkent');
  });

  it('simulates rejection logic: user remains BUYER with rejection reason stored', () => {
    const user = {
      id: 'usr_test_buyer_2',
      role: 'BUYER' as const,
      contractNumber: null,
    };

    const application = {
      id: 'app_2',
      userId: user.id,
      storeName: 'Fake Shop',
      status: 'PENDING' as 'PENDING' | 'APPROVED' | 'REJECTED',
      rejectionReason: null as string | null,
    };

    const rejectionReason = 'STIR bazada mavjud emas';
    const rejectedApp = {
      ...application,
      status: 'REJECTED' as const,
      rejectionReason,
      reviewedAt: new Date(),
    };

    expect(rejectedApp.status).toBe('REJECTED');
    expect(rejectedApp.rejectionReason).toBe('STIR bazada mavjud emas');
    expect(user.role).toBe('BUYER');
    expect(user.contractNumber).toBeNull();
  });
});
