export const PART_ZONES = [
  { id: 'all', label: 'Hammasi', fullLabel: 'Barcha ehtiyot qismlar' },
  { id: 'engine', label: 'Dvigatel va Motor', fullLabel: 'Dvigatel va motor qismlari' },
  { id: 'chassis', label: 'Xodovoy / Podveska', fullLabel: 'Xodovoy va podveska tizimi' },
  { id: 'brakes', label: 'Tormoz tizimi', fullLabel: 'Tormoz tizimi va kolodkalar' },
  { id: 'body', label: 'Kuzov va Bamper', fullLabel: 'Kuzov detallari va bamperlar' },
  { id: 'electrics', label: 'Faralar va Elektr', fullLabel: 'Faralar, optika va elektronika' },
  { id: 'oil_filters', label: 'Moy va Filtrlar', fullLabel: 'Moylar, texnik suyuqliklar va filtrlar' },
  { id: 'wheels', label: 'Balon va Diskalar', fullLabel: 'Balonlar, shinalar va diskalar' },
] as const;

export type PartZoneId = (typeof PART_ZONES)[number]['id'];

/** Only catalog-supported part zones are accepted in filter URLs. */
export function parsePartZone(value: string | null | undefined): PartZoneId {
  return PART_ZONES.find(zone => zone.id === value)?.id || 'all';
}

export function catalogZoneHref(value: string | null | undefined): string {
  return `/catalog?zone=${parsePartZone(value)}#catalog-results`;
}

/** Seller-entered category labels are freeform, so each zone accepts common catalog terms. */
export const PART_ZONE_CATEGORY_ALIASES: Record<Exclude<PartZoneId, 'all'>, string[]> = {
  engine: [
    'Dvigatel va Motor',
    'Dvigatel',
    'Dvigatel tizimi',
    'Motor',
    'Engine',
    'Engine system',
    'Sovutish tizimi',
    'Yoqilg‘i tizimi',
    'Moylash tizimi',
    'Porshen',
    'Klanap',
    'Grm',
    'Svecha',
  ],
  chassis: [
    'Xodovoy / Podveska',
    'Xodovoy',
    'Podveska',
    'Amortizator',
    'Stoyka',
    'Richag',
    'Tyaga',
    'Sharovoy',
    'Saylenblok',
    'Rul',
    'Rul kalonkasi',
    'Rul reykasi',
    'Prujina',
    'Suspension',
    'Chassis',
  ],
  brakes: [
    'Tormoz',
    'Tormoz tizimi',
    'Tormoz diski',
    'Tormoz kolodkasi',
    'Kolodka',
    'Nakladka',
    'Suport',
    'Brake',
    'Brake system',
    'Brake pads',
  ],
  body: [
    'Kuzov va Bamper',
    'Kuzov',
    'Kuzov qismlari',
    'Bamper',
    'Bufer',
    'Body',
    'Bumper',
    'Kaput',
    'Kapot',
    'Eshik',
    'Krilo',
    'Qanot',
    'Bagaj',
    'Oyna',
  ],
  electrics: [
    'Faralar va Elektr',
    'Fara',
    'Faralar',
    'Optika',
    'Chiroq',
    'Stop',
    'Lighting',
    'Headlight',
    'Headlamp',
    'Elektronika',
    'Generator',
    'Starter',
    'Datchik',
    'Sensor',
    'Simlar',
  ],
  oil_filters: [
    'Moy',
    'Motor moyi',
    'Filtr',
    'Havo filtri',
    'Moy filtri',
    'Salona filtri',
    'Yoqilg‘i filtri',
    'Antifriz',
    'Tosol',
    'Suyuqlik',
    'Oil',
    'Filter',
  ],
  wheels: [
    'Balon',
    'Balonlar',
    'Balon va diskalar',
    'Shina',
    'Shinalar',
    'Disk',
    'Diskalar',
    'G‘ildirak',
    'Gildirak',
    'Wheel',
    'Tire',
    'Wheel & Tire',
  ],
};

export function getPartZoneCategoryAliases(zone: string | null | undefined): string[] {
  if (!zone || zone === 'all' || !Object.prototype.hasOwnProperty.call(PART_ZONE_CATEGORY_ALIASES, zone)) {
    return [];
  }

  return PART_ZONE_CATEGORY_ALIASES[zone as Exclude<PartZoneId, 'all'>];
}
