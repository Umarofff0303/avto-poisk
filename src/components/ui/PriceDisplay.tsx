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
  className = 'font-bold text-foreground',
  secondaryClassName = 'ml-1.5 text-xs text-muted',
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
    <span className="inline-flex flex-wrap items-baseline font-mono tabular-nums">
      <span className={className}>{primaryText}</span>
      {showSecondary && secondaryText && (
        <span className={secondaryClassName}>{secondaryText}</span>
      )}
    </span>
  );
}

