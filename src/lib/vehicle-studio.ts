import type { PartZoneId } from './part-zones';

/** Local licensed reference asset, independent of the buyer's vehicle selection. */
export const VEHICLE_MODEL_URL = '/models/ferrari-458/ferrari-optimized.glb';

/** GLTFLoader suffixes repeated mesh names; inspect the hit mesh before its parents. */
export function getVehiclePartZone(names: readonly string[], hit?: { x: number; y: number; z: number }): PartZoneId | null {
  for (const rawName of names) {
    const name = rawName.toLowerCase();
    // The authored glass mesh combines windows and front lamp covers.
    if (name === 'glass' && hit && hit.z < -1.5 && Math.abs(hit.x) > 0.4) return 'electrics';
    if (name.startsWith('steering')) return 'chassis';
    if (name === 'brakes') return 'electrics'; // The original asset names its rear brake light "brakes".
    if (/^brake(?:_|$)/.test(name)) return 'brakes';
    if (/^(lights|leds|wipers)(?:_|$)/.test(name)) return 'electrics';
    if (/^(wheel|rim|tire|centre|nuts)(?:_|$)/.test(name)) return 'wheels';
    if (/^(body|glass|trim|chrome|grills|metal|plastic_gray|yellow_trim)(?:_|$)/.test(name)) return 'body';
  }
  return null;
}

/** World-space markers on the model: front -Z; the engine is behind the cabin. */
export const VEHICLE_HOTSPOTS: { zone: PartZoneId; label: string; position: [number, number, number] }[] = [
  { zone: 'engine', label: 'Dvigatel', position: [0, 1.02, 0.65] },
  { zone: 'electrics', label: 'Faralar', position: [0.73, 0.82, -1.95] },
  { zone: 'wheels', label: 'Disk va shina', position: [1.03, 0.36, -1.15] },
  { zone: 'chassis', label: 'Xodovoy', position: [-0.98, 0.38, 0.25] },
];
