'use client';

import React from 'react';
import { useCurrency } from '@/context/CurrencyContext';
import { formatSpaceGroupedNumber, isNegotiablePrice, parsePriceNumber } from '@/lib/format-price';

interface PriceDisplayProps {
  priceUzs: number | string | null | undefined;
  priceUsd: number | string | null | undefined;
  showSecondary?: boolean;
  className?: string;
  secondaryClassName?: string;
  monospace?: boolean;
}

export function PriceDisplay({
  priceUzs,
  priceUsd,
  showSecondary = false,
  className = 'font-bold text-foreground',
  secondaryClassName = 'ml-1.5 text-xs text-muted',
  monospace = false,
}: PriceDisplayProps) {
  const { currency, formatPrice } = useCurrency();

  const negotiable = isNegotiablePrice(priceUzs, priceUsd, currency);
  if (negotiable) {
    return (
      <span className="inline-flex items-center rounded border border-[#E2E5EA] bg-[#F5F6F8] px-2 py-0.5 font-sans text-xs font-semibold text-[#52525B]">
        Kelishiladi
      </span>
    );
  }

  const primaryText = formatPrice(priceUzs, priceUsd);

  let secondaryText = '';
  if (showSecondary) {
    if (currency === 'UZS') {
      const numUsd = parsePriceNumber(priceUsd);
      if (numUsd !== null && numUsd > 0) {
        secondaryText = `($${numUsd.toFixed(2)})`;
      }
    } else {
      const numUzs = parsePriceNumber(priceUzs);
      if (numUzs !== null && numUzs > 0) {
        secondaryText = `(${formatSpaceGroupedNumber(numUzs)} so'm)`;
      }
    }
  }

  return (
    <span className={`inline-flex flex-wrap items-baseline ${monospace ? 'font-mono tabular-nums' : ''}`}>
      <span className={className}>{primaryText}</span>
      {showSecondary && secondaryText && (
        <span className={secondaryClassName}>{secondaryText}</span>
      )}
    </span>
  );
}
