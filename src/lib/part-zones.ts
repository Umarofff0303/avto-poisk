export const PART_ZONES = [
  { id: 'all', label: 'Hammasi', fullLabel: 'Barcha qismlar' },
  { id: 'engine', label: 'Dvigatel', fullLabel: 'Dvigatel va motor' },
  { id: 'wheels', label: 'Balon / Diskalar', fullLabel: 'Balon va diskalar' },
  { id: 'brakes', label: 'Tormoz', fullLabel: 'Tormoz tizimi' },
  { id: 'body', label: 'Kuzov / Bamper', fullLabel: 'Kuzov va bamper' },
  { id: 'lights', label: 'Faralar', fullLabel: 'Faralar va yoritish' },
] as const;

export type PartZoneId = (typeof PART_ZONES)[number]['id'];

/** Seller-entered category labels are freeform, so each zone accepts common catalog terms. */
export const PART_ZONE_CATEGORY_ALIASES: Record<Exclude<PartZoneId, 'all'>, string[]> = {
  engine: [
    'Dvigatel',
    'Dvigatel tizimi',
    'Motor',
    'Engine',
    'Engine system',
    'Sovutish tizimi',
    'Yoqilg‘i tizimi',
    'Moylash tizimi',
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
  brakes: [
    'Tormoz',
    'Tormoz tizimi',
    'Tormoz diski',
    'Tormoz kolodkasi',
    'Brake',
    'Brake system',
    'Brake pads',
  ],
  body: [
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
  ],
  lights: [
    'Fara',
    'Faralar',
    'Optika',
    'Chiroq',
    'Lighting',
    'Headlight',
    'Headlamp',
  ],
};

export function getPartZoneCategoryAliases(zone: string | null | undefined): string[] {
  if (!zone || zone === 'all' || !Object.prototype.hasOwnProperty.call(PART_ZONE_CATEGORY_ALIASES, zone)) {
    return [];
  }

  return PART_ZONE_CATEGORY_ALIASES[zone as Exclude<PartZoneId, 'all'>];
}
