export type CoordinateSource = 'exact_pin' | 'shared_map_link' | 'market_estimate';

export function coordinateSourceLabel(source: CoordinateSource | undefined): string {
  if (source === 'exact_pin') return 'Aniq do‘kon manzili';
  if (source === 'shared_map_link') return 'Sotuvchi yuborgan xarita havolasi';
  return 'Taxminiy avtobozor markazi (GPS aniqlanmagan)';
}
