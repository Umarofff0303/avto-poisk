'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type Currency = 'UZS' | 'USD';

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  toggleCurrency: () => void;
  formatPrice: (priceUzs: number | string | null | undefined, priceUsd: number | string | null | undefined) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const STORAGE_KEY = 'avtopoisk_currency';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>('UZS');

  useEffect(() => {
    // Hydrate from localStorage or cookie
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY) as Currency | null;
      if (saved === 'UZS' || saved === 'USD') {
        setCurrencyState(saved);
      }
    }
  }, []);

  const setCurrency = useCallback((newCurrency: Currency) => {
    setCurrencyState(newCurrency);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, newCurrency);
      document.cookie = `${STORAGE_KEY}=${newCurrency}; path=/; max-age=31536000; SameSite=Lax`;
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'UZS' ? 'USD' : 'UZS');
  }, [currency, setCurrency]);

  const formatPrice = useCallback(
    (
      priceUzs: number | string | null | undefined,
      priceUsd: number | string | null | undefined
    ): string => {
      if (currency === 'UZS') {
        if (priceUzs === null || priceUzs === undefined || priceUzs === '') return '--';
        const num = typeof priceUzs === 'string' ? parseFloat(priceUzs) : priceUzs;
        if (isNaN(num)) return '--';
        return new Intl.NumberFormat('uz-UZ').format(Math.round(num)) + " so'm";
      } else {
        if (priceUsd === null || priceUsd === undefined || priceUsd === '') return '--';
        const num = typeof priceUsd === 'string' ? parseFloat(priceUsd) : priceUsd;
        if (isNaN(num)) return '--';
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
      }
    },
    [currency]
  );

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, toggleCurrency, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}

