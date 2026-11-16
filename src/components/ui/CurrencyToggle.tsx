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
      className={`inline-flex items-center rounded-full bg-slate-100 p-0.5 text-xs font-semibold dark:bg-slate-800 ${className}`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={currency === 'UZS'}
        onClick={() => setCurrency('UZS')}
        className={`rounded-full px-2.5 py-1 transition-all ${
          currency === 'UZS'
            ? 'bg-blue-600 text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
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
            ? 'bg-blue-600 text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
        }`}
      >
        USD
      </button>
    </div>
  );
}

