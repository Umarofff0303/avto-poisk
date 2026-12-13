'use client';
import { useCurrency } from '@/context/CurrencyContext';
export function CurrencyToggle({ className = '', variant = 'default' }: { className?: string; variant?: 'default' | 'buyer' }) {
  const { currency, setCurrency } = useCurrency();
  const palette = variant === 'buyer'
    ? { border: 'border-[#E2E5EA]', active: 'bg-[#0A1F44] text-white', idle: 'text-[#667085] hover:bg-[#F0F2F5]' }
    : { border: 'border-[#E5E5EA]', active: 'bg-[#1D1D1F] text-white', idle: 'text-[#86868B] hover:bg-slate-100' };
  const radius = variant === 'buyer' ? 'rounded' : 'rounded-md';
  return <div role="group" aria-label="Valyuta tanlash" className={`inline-flex h-9 shrink-0 items-center ${radius} border ${palette.border} bg-white p-0.5 ${className}`}>
    {(['UZS', 'USD'] as const).map(value => <button key={value} type="button" aria-pressed={currency === value} onClick={() => setCurrency(value)} className={`h-full rounded px-1.5 font-mono text-xs font-bold tabular-nums sm:px-2.5 ${currency === value ? palette.active : palette.idle}`}>{value}</button>)}
  </div>;
}
