'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function ListingFormSection({ title, initialOpen = false, children }: { title: string; initialOpen?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (ref.current && window.matchMedia('(min-width: 1024px)').matches) ref.current.open = true; }, []);
  return <details ref={ref} open={initialOpen} className="self-start rounded-lg border bg-white p-6">
    <summary className="min-h-11 cursor-pointer text-lg font-semibold">{title}</summary>
    <div className="mt-4">{children}</div>
  </details>;
}
