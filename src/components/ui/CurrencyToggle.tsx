'use client';
import { useCurrency } from '@/context/CurrencyContext';
export function CurrencyToggle({ className = '' }: { className?: string }) {
  const { currency, setCurrency } = useCurrency();
  return <div role="group" aria-label="Valyuta tanlash" className={`inline-flex h-9 shrink-0 items-center rounded-md border border-[#E5E5EA] bg-white p-0.5 ${className}`}>
    {(['UZS', 'USD'] as const).map(value => <button key={value} type="button" aria-pressed={currency === value} onClick={() => setCurrency(value)} className={`h-full rounded px-1.5 font-mono text-xs font-bold tabular-nums transition-colors sm:px-2.5 ${currency === value ? 'bg-[#1D1D1F] text-white' : 'text-[#86868B] hover:bg-slate-100'}`}>{value}</button>)}
  </div>;
}
