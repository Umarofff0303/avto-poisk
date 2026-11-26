'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import type { PartsMapInnerProps, MapMarkerItem } from './PartsMapInner';

export type { MapMarkerItem };

// SSR-Safe dynamic loading of Leaflet map (prevents 'window is not defined' and React 19 SSR issues)
const DynamicPartsMapInner = dynamic(() => import('./PartsMapInner'), {
  ssr: false,
  loading: () => (
    <div
      style={{ minHeight: '190px' }}
      className="flex h-full w-full items-center justify-center rounded-md border border-[#E5E5EA] bg-[#F5F5F7] text-xs font-medium text-[#86868B]"
    >
      <div className="flex items-center gap-2">
        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        <span>Xarita yuklanmoqda…</span>
      </div>
    </div>
  ),
});

export function PartsMap(props: PartsMapInnerProps) {
  return <DynamicPartsMapInner {...props} />;
}
