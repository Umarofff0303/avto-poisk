import { describe, it, expect } from 'vitest';
import {
  UZBEKISTAN_LOCATIONS,
  getFallbackCoordinates,
} from '@/lib/uzbekistan-locations';

describe('Uzbekistan Locations & Map Fallback Engine', () => {
  it('contains comprehensive pre-configured auto markets across Uzbekistan', () => {
    expect(UZBEKISTAN_LOCATIONS.sergeli).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.sergeli.lat).toBe(41.2235);
    expect(UZBEKISTAN_LOCATIONS.sergeli.lng).toBe(69.2154);

    expect(UZBEKISTAN_LOCATIONS.andijon).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.andijon.name).toContain('Bog‘i Shamol');

    expect(UZBEKISTAN_LOCATIONS.samarqand).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.fargona).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.buxoro).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.qarshi).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.urganch).toBeDefined();
    expect(UZBEKISTAN_LOCATIONS.nukus).toBeDefined();
  });

  it('resolves fallback coordinates from region name or address string', () => {
    // Andijon
    const andijonCoords = getFallbackCoordinates('Andijon viloyati, Asaka tumani');
    expect(andijonCoords.name).toBe('Andijon mashina bozori (Bog‘i Shamol)');
    expect(andijonCoords.lat).toBe(40.7511);
    expect(andijonCoords.lng).toBe(72.3614);

    // Samarqand
    const samarqandCoords = getFallbackCoordinates('Samarqand shahar, Registon');
    expect(samarqandCoords.name).toBe('Samarqand mashina bozori');
    expect(samarqandCoords.lat).toBe(39.6742);

    // Farhod bozori
    const farhodCoords = getFallbackCoordinates('Farhod bozori, 2-qator');
    expect(farhodCoords.name).toBe('Farhod avtozapchast bozori');
    expect(farhodCoords.lat).toBe(41.2858);
  });

  it('safely falls back to default Sergeli coordinates when address is unknown or null', () => {
    const defaultNull = getFallbackCoordinates(null);
    expect(defaultNull.lat).toBe(41.2235);
    expect(defaultNull.lng).toBe(69.2154);
    expect(defaultNull.name).toBe('Sergeli avtomobil bozori');

    const defaultUnknown = getFallbackCoordinates('Noma‘lum manzil 123');
    expect(defaultUnknown.lat).toBe(41.2235);
    expect(defaultUnknown.lng).toBe(69.2154);
  });
});
