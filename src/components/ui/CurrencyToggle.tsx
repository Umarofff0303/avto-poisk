'use client';
import { useCurrency } from '@/context/CurrencyContext';
export function CurrencyToggle({ className = '', variant = 'default' }: { className?: string; variant?: 'default' | 'buyer' }) {
  const { currency, setCurrency } = useCurrency();
  const palette = variant === 'buyer'
    ? { border: 'border-[#E2E5EA]', active: 'bg-[#0A1F44] text-white', idle: 'text-[#667085] hover:bg-[#F0F2F5]' }
    : { border: 'border-[#E2E5EA]', active: 'bg-[#182230] text-white', idle: 'text-[#667085] hover:bg-slate-100' };
  const radius = variant === 'buyer' ? 'rounded' : 'rounded-md';
  return <div role="group" aria-label="Valyuta tanlash" className={`inline-flex shrink-0 items-center ${radius} border ${palette.border} bg-white p-0.5 ${className}`}>
    {(['UZS', 'USD'] as const).map(value => <button key={value} type="button" aria-pressed={currency === value} onClick={() => setCurrency(value)} className={`min-h-11 min-w-11 rounded px-2 text-xs font-semibold ${currency === value ? palette.active : palette.idle}`}>{value}</button>)}
  </div>;
}
