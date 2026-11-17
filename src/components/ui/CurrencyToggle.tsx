'use client';

import React from 'react';
import { useCurrency } from '@/context/CurrencyContext';

interface CurrencyToggleProps {
  className?: string;
}

export function CurrencyToggle({ className = '' }: CurrencyToggleProps) {
  const { currency, setCurrency } = useCurrency();

  return (
    <div
      role="radiogroup"
      aria-label="Valyuta tanlash"
      className={`inline-flex items-center rounded border border-white/[0.08] bg-[#121215] p-0.5 font-mono text-[10px] font-semibold tracking-wide ${className}`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={currency === 'UZS'}
        onClick={() => setCurrency('UZS')}
        className={`rounded-full px-2.5 py-1 transition-all ${
          currency === 'UZS'
            ? 'bg-teal-400 text-zinc-950'
            : 'text-zinc-500 hover:text-zinc-100'
        }`}
      >
        UZS
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={currency === 'USD'}
        onClick={() => setCurrency('USD')}
        className={`rounded-full px-2.5 py-1 transition-all ${
          currency === 'USD'
            ? 'bg-teal-400 text-zinc-950'
            : 'text-zinc-500 hover:text-zinc-100'
        }`}
      >
        USD
      </button>
    </div>
  );
}

