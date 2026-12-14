'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import type { LocationPickerMapInnerProps } from './LocationPickerMapInner';

const DynamicLocationPickerInner = dynamic(() => import('./LocationPickerMapInner'), {
  ssr: false,
  loading: () => (
    <div
      style={{ height: '280px' }}
      className="flex h-full w-full items-center justify-center rounded-md border border-[#E2E5EA] bg-[#F5F6F8] text-xs font-medium text-[#667085]"
    >
      <div className="flex items-center gap-2">
        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        <span>Joylashuv xaritasi yuklanmoqda…</span>
      </div>
    </div>
  ),
});

export function LocationPickerMap(props: LocationPickerMapInnerProps) {
  return <DynamicLocationPickerInner {...props} />;
}
