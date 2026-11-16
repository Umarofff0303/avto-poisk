'use client';

import React from 'react';
import { useCurrency } from '@/context/CurrencyContext';

interface PriceDisplayProps {
  priceUzs: number | string | null | undefined;
  priceUsd: number | string | null | undefined;
  showSecondary?: boolean;
  className?: string;
  secondaryClassName?: string;
}

export function PriceDisplay({
  priceUzs,
  priceUsd,
  showSecondary = false,
  className = 'font-bold text-slate-900 dark:text-white',
  secondaryClassName = 'text-xs text-slate-500 dark:text-slate-400 ml-1.5',
}: PriceDisplayProps) {
  const { currency, formatPrice } = useCurrency();

  const primaryText = formatPrice(priceUzs, priceUsd);

  let secondaryText = '';
  if (showSecondary) {
    if (currency === 'UZS' && priceUsd) {
      const numUsd = typeof priceUsd === 'string' ? parseFloat(priceUsd) : priceUsd;
      secondaryText = `($${numUsd.toFixed(2)})`;
    } else if (currency === 'USD' && priceUzs) {
      const numUzs = typeof priceUzs === 'string' ? parseFloat(priceUzs) : priceUzs;
      secondaryText = `(${new Intl.NumberFormat('uz-UZ').format(Math.round(numUzs))} so'm)`;
    }
  }

  return (
    <span className="inline-flex items-baseline">
      <span className={className}>{primaryText}</span>
      {showSecondary && secondaryText && (
        <span className={secondaryClassName}>{secondaryText}</span>
      )}
    </span>
  );
}

