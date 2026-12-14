export type AdminTabId =
  | 'MONETIZATION'
  | 'TOPUPS'
  | 'APPLICATIONS'
  | 'SELLERS'
  | 'CATALOG'
  | 'ANALYTICS'
  | 'DATABASE';

export interface SystemConfigState {
  chargeMode: 'FREE' | 'FIXED_FEE' | 'PERCENTAGE';
  freeListingLimit: number;
  fixedFeeAmount: number;
  percentageRate: number;
  usdToUzsRate: number;
  manualOverride: boolean;
  adminCardNumber: string;
  adminCardName: string;
}

export type AdminRecordTable = 'listings' | 'requests' | 'walletTransactions';
export type AdminSettingsSection = 'GENERAL' | 'MONETIZATION' | 'RATES' | 'PAYMENT' | 'INTEGRATIONS';

export interface AdminOverviewData {
  listings: { total: number; active: number };
  sellers: number;
  buyers: number;
  applicationsPending: number;
  payments: { pending: number; approved: number; rejected: number };
  listingFeesThisMonthUzs: number;
  recentListings: Array<{
    id: string;
    title: string;
    seller: string;
    region: string | null;
    priceUzs: number;
    createdAt: string;
  }>;
  listingModerationAvailable: boolean;
  adminActivityAvailable: boolean;
}

export interface AdminSeller {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  contractNumber: string | null;
  telegramId: string | null;
  telegramUsername: string | null;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  region: string | null;
  specializationBrands: string[];
  walletBalance: number;
  freeQuotaUsed: number;
  createdAt: string;
  _count: {
    listings: number;
    requestOffers: number;
  };
}

export interface PendingTopUp {
  id: string;
  amount: number;
  receiptImage: string;
  createdAt: string;
  seller: {
    id: string;
    name: string;
    phone: string;
    walletBalance: number;
  };
}

export interface ModerationListing {
  id: string;
  title: string;
  priceUzs: number;
  priceUsd: number;
  status: string;
  sellerName: string;
  createdAt: string;
}

export interface AdminApplication {
  id: string;
  userId: string;
  storeName: string;
  phone: string;
  innOrTaxId: string | null;
  address: string;
  region: string;
  specializationBrands: string[];
  notes: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    telegramUsername: string | null;
    telegramId: string | null;
    role: 'BUYER' | 'SELLER' | 'ADMIN';
  };
}

export interface AdminAccount {
  id: string;
  name: string | null;
  email: string | null;
  createdAt: string;
}

export interface UnmatchedQueryItem {
  query: string;
  count: number;
  lastSearched: string;
}
