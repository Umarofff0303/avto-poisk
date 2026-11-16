import { describe, it, expect } from 'vitest';
import {
  calculateBillingStatus,
  calculateListingFee,
  SystemBillingConfig,
  UserBillingState,
} from '@/lib/billing';

describe('Seller Billing Status & Monetization Engine', () => {
  const baseConfig: SystemBillingConfig = {
    chargeMode: 'FIXED_FEE',
    freeListingLimit: 20,
    fixedFeeAmount: 5000,
    percentageRate: 2.5,
    usdToUzsRate: 12800,
  };

  it('FREE mode: nextListingFee is 0 and canPublish is true even with 0 wallet balance', () => {
    const config: SystemBillingConfig = { ...baseConfig, chargeMode: 'FREE' };
    const user: UserBillingState = { walletBalance: 0, freeQuotaUsed: 50 };

    const status = calculateBillingStatus(config, user, 100000);

    expect(status.chargeMode).toBe('FREE');
    expect(status.nextListingFeeUzs).toBe(0);
    expect(status.canPublish).toBe(true);
    expect(status.freeListingsRemaining).toBe(0);
  });

  it('Within free quota: nextListingFee is 0 and canPublish is true', () => {
    const user: UserBillingState = { walletBalance: 0, freeQuotaUsed: 5 };

    const status = calculateBillingStatus(baseConfig, user, 200000);

    expect(status.freeListingsUsed).toBe(5);
    expect(status.freeListingsRemaining).toBe(15);
    expect(status.nextListingFeeUzs).toBe(0);
    expect(status.canPublish).toBe(true);
  });

  it('FIXED_FEE when quota is exhausted and balance is sufficient', () => {
    const user: UserBillingState = { walletBalance: 10000, freeQuotaUsed: 20 };

    const status = calculateBillingStatus(baseConfig, user);

    expect(status.freeListingsRemaining).toBe(0);
    expect(status.nextListingFeeUzs).toBe(5000);
    expect(status.canPublish).toBe(true);
  });

  it('FIXED_FEE when quota is exhausted and balance is insufficient', () => {
    const user: UserBillingState = { walletBalance: 2000, freeQuotaUsed: 25 };

    const status = calculateBillingStatus(baseConfig, user);

    expect(status.freeListingsRemaining).toBe(0);
    expect(status.nextListingFeeUzs).toBe(5000);
    expect(status.canPublish).toBe(false);
  });

  it('PERCENTAGE mode when quota is exhausted calculates fee from sample price', () => {
    const config: SystemBillingConfig = {
      ...baseConfig,
      chargeMode: 'PERCENTAGE',
      percentageRate: 2.0, // 2%
    };
    const userSufficient: UserBillingState = { walletBalance: 5000, freeQuotaUsed: 20 };
    const statusSufficient = calculateBillingStatus(config, userSufficient, 200000); // 2% of 200,000 = 4,000 UZS

    expect(statusSufficient.nextListingFeeUzs).toBe(4000);
    expect(statusSufficient.canPublish).toBe(true);

    const userInsufficient: UserBillingState = { walletBalance: 1000, freeQuotaUsed: 20 };
    const statusInsufficient = calculateBillingStatus(config, userInsufficient, 200000);

    expect(statusInsufficient.nextListingFeeUzs).toBe(4000);
    expect(statusInsufficient.canPublish).toBe(false);
  });

  it('Quota limit boundary: exact transition from free to billable', () => {
    // 19 used out of 20 limit -> free
    expect(calculateListingFee(baseConfig, 19, 100000)).toBe(0);

    // Exactly 20 used -> billable
    expect(calculateListingFee(baseConfig, 20, 100000)).toBe(5000);

    // 21 used -> billable
    expect(calculateListingFee(baseConfig, 21, 100000)).toBe(5000);
  });
});
