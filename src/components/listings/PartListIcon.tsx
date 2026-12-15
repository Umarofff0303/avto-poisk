import { ShoppingCart } from 'lucide-react';

export type PartListIconKind = 'add' | 'saved' | 'list';

const CART_FRAME_PATH =
  'M2.5 4.5h2.4l2.1 10.1a1.5 1.5 0 0 0 1.48 1.2h8.92a1.5 1.5 0 0 0 1.46-1.14L20.5 9H5.85';
const CART_BASKET_FILL_PATH =
  'M5.85 9H20.5l-1.64 5.66a1.5 1.5 0 0 1-1.46 1.14H8.48A1.5 1.5 0 0 1 7 14.6Z';
const CART_BADGE_PATH: Record<'add' | 'saved', string> = {
  add: 'M13.8 2.8v4.8M11.4 5.2h4.8',
  saved: 'M10.8 5.2l2.1 2.1 4.4-4.5',
};

/** Renders shopping-cart icons for default, added, and header/summary states. */
export function PartListIcon({ kind, size = 24 }: { kind: PartListIconKind; size?: number }) {
  if (kind === 'list') {
    return <ShoppingCart size={size} strokeWidth={1.85} aria-hidden="true" className="shrink-0" />;
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {kind === 'saved' && (
        <path d={CART_BASKET_FILL_PATH} fill="currentColor" fillOpacity={0.18} stroke="none" />
      )}
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="17.5" cy="20" r="1.4" />
      <path d={CART_FRAME_PATH} />
      <path d={CART_BADGE_PATH[kind]} />
    </svg>
  );
}
