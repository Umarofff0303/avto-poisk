export interface SystemBillingConfig {
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  freeListingLimit: number;
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
}

export interface UserBillingState {
  walletBalance: number;
  freeQuotaUsed: number;
}

export interface CalculatedBillingStatus {
  // Frontend expected fields
  freeQuotaUsed: number;
  freeListingLimit: number;
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
  walletBalance: number;

  // Contract fields
  balanceUzs: number;
  freeListingsUsed: number;
  freeListingsRemaining: number;
  nextListingFeeUzs: number;
  canPublish: boolean;
}

/**
 * Calculates billing status for a seller based on system config and user quota/balance
 */
export function calculateBillingStatus(
  config: SystemBillingConfig,
  user: UserBillingState,
  samplePriceUzs = 0
): CalculatedBillingStatus {
  const freeRemaining = Math.max(0, config.freeListingLimit - user.freeQuotaUsed);
  const isFree = config.chargeMode === 'FREE' || freeRemaining > 0;

  let nextListingFeeUzs = 0;
  if (!isFree) {
    if (config.chargeMode === 'FIXED_FEE') {
      nextListingFeeUzs = config.fixedFeeAmount;
    } else if (config.chargeMode === 'PERCENTAGE') {
      nextListingFeeUzs = Math.round(samplePriceUzs * (config.percentageRate / 100));
    }
  }

  const canPublish = isFree || user.walletBalance >= nextListingFeeUzs;

  return {
    freeQuotaUsed: user.freeQuotaUsed,
    freeListingLimit: config.freeListingLimit,
    chargeMode: config.chargeMode,
    fixedFeeAmount: config.fixedFeeAmount,
    percentageRate: config.percentageRate,
    usdToUzsRate: config.usdToUzsRate,
    walletBalance: user.walletBalance,

    balanceUzs: user.walletBalance,
    freeListingsUsed: user.freeQuotaUsed,
    freeListingsRemaining: freeRemaining,
    nextListingFeeUzs,
    canPublish,
  };
}

/**
 * Calculates listing publication fee according to SystemConfig and user's quota
 */
export function calculateListingFee(
  config: SystemBillingConfig,
  userQuotaUsed: number,
  priceInUzs: number
): number {
  if (config.chargeMode === 'FREE' || userQuotaUsed < config.freeListingLimit) {
    return 0;
  }
  if (config.chargeMode === 'FIXED_FEE') {
    return config.fixedFeeAmount;
  }
  if (config.chargeMode === 'PERCENTAGE') {
    return Math.round(priceInUzs * (config.percentageRate / 100));
  }
  return 0;
}
