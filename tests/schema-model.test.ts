import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Prisma Schema & Database Models Specification', () => {
  const schemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  it('declares PostgreSQL datasource and client generator', () => {
    expect(schema).toContain('provider = "postgresql"');
    expect(schema).toContain('provider = "prisma-client-js"');
  });

  it('contains all required business domain enums', () => {
    const requiredEnums = [
      'enum Role',
      'enum ChargeMode',
      'enum TopUpStatus',
      'enum ListingStatus',
      'enum Condition',
      'enum PartRequestStatus',
      'enum TransactionType',
    ];

    for (const e of requiredEnums) {
      expect(schema).toContain(e);
    }
  });

  it('contains User model with telegramId (BigInt), roles, and walletBalance', () => {
    expect(schema).toMatch(/model User\s*\{/);
    expect(schema).toContain('telegramId            BigInt?');
    expect(schema).toContain('role                  Role');
    expect(schema).toContain('walletBalance         Decimal');
    expect(schema).toContain('freeQuotaUsed         Int');
  });

  it('contains Listing model persisting dual prices (priceUsd & priceUzs)', () => {
    expect(schema).toMatch(/model Listing\s*\{/);
    expect(schema).toContain('priceUsd          Decimal');
    expect(schema).toContain('priceUzs          Decimal');
    expect(schema).toContain('currency          String');
    expect(schema).toContain('oemNumber         String?');
    expect(schema).toContain('condition         Condition');
    expect(schema).toContain('status            ListingStatus');
  });

  it('contains Vehicle Catalog models (CarBrand & CarModel)', () => {
    expect(schema).toMatch(/model CarBrand\s*\{/);
    expect(schema).toMatch(/model CarModel\s*\{/);
    expect(schema).toContain('vinPrefixes    String[]');
    expect(schema).toContain('years          Int[]');
  });

  it('contains SystemConfig singleton model with dynamic monetization fields', () => {
    expect(schema).toMatch(/model SystemConfig\s*\{/);
    expect(schema).toContain('id                String      @id @default("singleton")');
    expect(schema).toContain('freeListingLimit  Int');
    expect(schema).toContain('chargeMode        ChargeMode');
    expect(schema).toContain('fixedFeeAmount    Decimal');
    expect(schema).toContain('percentageRate    Decimal');
    expect(schema).toContain('usdToUzsRate      Decimal');
    expect(schema).toContain('manualOverride    Boolean');
    expect(schema).toContain('adminCardNumber   String');
  });

  it('contains TopUpRequest and WalletTransaction models for manual receipts', () => {
    expect(schema).toMatch(/model TopUpRequest\s*\{/);
    expect(schema).toContain('receiptImage    String');
    expect(schema).toContain('status          TopUpStatus');
    expect(schema).toMatch(/model WalletTransaction\s*\{/);
    expect(schema).toContain('type            TransactionType');
  });

  it('contains PartRequest and RequestOffer models for real-time broadcasts', () => {
    expect(schema).toMatch(/model PartRequest\s*\{/);
    expect(schema).toContain('partName      String');
    expect(schema).toContain('status        PartRequestStatus');
    expect(schema).toMatch(/model RequestOffer\s*\{/);
    expect(schema).toContain('priceUsd      Decimal');
    expect(schema).toContain('priceUzs      Decimal');
  });

  it('contains EmailOtpToken and NextAuth adapter models', () => {
    expect(schema).toMatch(/model EmailOtpToken\s*\{/);
    expect(schema).toContain('otpHash    String');
    expect(schema).toContain('expiresAt  DateTime');
    expect(schema).toMatch(/model Account\s*\{/);
    expect(schema).toMatch(/model Session\s*\{/);
    expect(schema).toMatch(/model VerificationToken\s*\{/);
  });
});

