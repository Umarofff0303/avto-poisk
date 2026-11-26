import { CarFront, Cog, Disc3, Lightbulb, Wrench } from 'lucide-react';

export type PartShapeKind = 'wheel' | 'brake' | 'engine' | 'light' | 'body' | 'suspension' | 'vehicle';

export function getPartShapeKind(category?: string | null, title?: string): PartShapeKind {
  const label = `${category || ''} ${title || ''}`.toLocaleLowerCase();
  if (/tormoz|kolodka/.test(label)) return 'brake';
  if (/shina|balon|g‘ildirak|g'ildirak|disk/.test(label)) return 'wheel';
  if (/dvigatel|motor|mator|svecha/.test(label)) return 'engine';
  if (/fara|elektr|chiroq/.test(label)) return 'light';
  if (/kuzov|bamper|kapot/.test(label)) return 'body';
  if (/xodovoy|podveska|amortizator|rul/.test(label)) return 'suspension';
  return 'vehicle';
}

export function PartShapeIcon({ category, title, size = 16, className = '' }: {
  category?: string | null;
  title?: string;
  size?: number;
  className?: string;
}) {
  const kind = getPartShapeKind(category, title);
  if (kind === 'wheel') return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={className}>
    <circle cx="12" cy="12" r="9.3" strokeWidth="2.8" />
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 7.8V3.2M12 20.8v-4.6M7.8 12H3.2M20.8 12h-4.6M9 9l-3.3-3.3M18.3 18.3 15 15M15 9l3.3-3.3M5.7 18.3 9 15" strokeLinecap="round" />
  </svg>;

  const Icon = kind === 'brake'
    ? Disc3
    : kind === 'engine'
      ? Cog
      : kind === 'light'
        ? Lightbulb
        : kind === 'body'
          ? CarFront
          : kind === 'suspension'
            ? Wrench
            : CarFront;

  return <Icon size={size} aria-hidden="true" className={className} strokeWidth={1.9} />;
}
