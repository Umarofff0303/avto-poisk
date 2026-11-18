import type { CatalogCategory } from '@/lib/catalog';

// Technical line drawings are inline SVG: no remote image or WebGL dependency.
export function CategoryIcon({ category, className = '' }: { category: CatalogCategory; className?: string }) {
  const drawings: Record<CatalogCategory, React.ReactNode> = {
    all: <><rect x="10" y="10" width="17" height="17" /><rect x="37" y="10" width="17" height="17" /><rect x="10" y="37" width="17" height="17" /><rect x="37" y="37" width="17" height="17" /></>,
    engine: <><path d="M12 26h8l6-9h20v8h7v24H23l-7-8h-4z" /><path d="M5 27v16m7-8H5m24-24h14m-7 0v6m-4 11v11h12m-13 8h13m9-18h6v15h-6" /><path d="m28 28-4 7 6 5" /></>,
    chassis: <><path d="m25 8 15 4-2 7-15-4zm-5 42 15 4-2 7-15-4zM31 17l-8 34m12-33-8 34" /><path d="m20 20 20 5-22 2 20 5-22 2 20 5-22 2 20 5" /><circle cx="33" cy="9" r="3" /></>,
    brakes: <><circle cx="30" cy="33" r="23" /><circle cx="30" cy="33" r="11" /><circle cx="30" cy="33" r="4" /><path d="m14 23 4 2m2-10 3 4m-9 20 4-1m3 13 2-4m13 4-1-4m10-5-4-2m-3-24-2 4M45 17h10v24H45l-4-7V23z" /></>,
    body: <><path d="m9 25 7-10h32l7 10 4 6v19H5V31zM16 15l4 10h24l4-10M5 35l14 2v7H5m54-9-14 2v7h14M24 36h16v8H24" /><path d="M10 50v5h9v-5m26 0v5h9v-5" /></>,
    electrics: <><path d="M9 24c9-10 23-12 33-5v27c-13 6-26 2-33-6zM17 23v18m9-22v26m9-26v26m12-22h12m-12 9h14m-14 9h12" /><circle cx="26" cy="32" r="10" /></>,
    oil_filters: <><path d="M8 18h19v35H8zM11 13h13v5M12 25h11m-11 7h11m-11 7h11M37 21h18l3 7v25H34V28zM40 14h12v7M39 31h14v13H39" /><path d="m45 34-3 5h6z" /></>,
    wheels: <><circle cx="32" cy="32" r="26" /><circle cx="32" cy="32" r="19" /><circle cx="32" cy="32" r="5" /><path d="m32 13-3 14m20-1-13 4m7 16-9-10m-14 9 9-9m-15-9 13 3M19 10l3 5m22-5-3 5M7 27l6 2m39-1 6-1M18 54l4-5m22 4-3-5" /></>,
  };
  return <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>{drawings[category]}</svg>;
}
