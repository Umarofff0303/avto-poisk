/**
 * Comprehensive Automotive VIN Decoder for Uzbekistan
 * Specifically tailored for UzAuto Motors (GM Uzbekistan, UzDaewooAuto),
 * ADM Jizzakh (Kia, Chery), BYD Uzbekistan, and major global imports.
 */

export interface DecodedVinResult {
  valid: boolean;
  cleanVin: string;
  year?: number;
  brandId?: string;
  brandName?: string;
  modelId?: string;
  modelName?: string;
  country?: string;
  plant?: string;
  error?: string;
}

// ISO 3779 10th Character Model Year Mapping (1980 - 2039)
export const VIN_YEAR_MAP: Record<string, number> = {
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014,
  F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
  L: 2020, M: 2021, N: 2022, P: 2023, R: 2024,
  S: 2025, T: 2026, V: 2027, W: 2028, X: 2029,
  Y: 2030, '1': 2001, '2': 2002, '3': 2003, '4': 2004,
  '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009,
};

// Major World Manufacturer Identifiers (WMI)
export const WMI_MAP: Record<string, { brandId: string; brandName: string; country: string; plant?: string }> = {
  XWB: { brandId: 'chevrolet', brandName: 'Chevrolet (UzAuto)', country: 'O‘zbekiston', plant: 'Asaka / Pitnak Zavodi' },
  KL1: { brandId: 'chevrolet', brandName: 'Chevrolet / Daewoo', country: 'Janubiy Koreya / O‘zbekiston SKD', plant: 'GM Korea / UzAuto' },
  X96: { brandId: 'isuzu', brandName: 'SamAuto (Isuzu)', country: 'O‘zbekiston', plant: 'Samarqand Avtomobil Zavodi' },
  LGX: { brandId: 'byd', brandName: 'BYD Uzbekistan', country: 'O‘zbekiston / Xitoy', plant: 'Jizzax Zavodi' },
  XWW: { brandId: 'kia', brandName: 'Kia (ADM Jizzakh)', country: 'O‘zbekiston', plant: 'ADM Jizzax Zavodi' },
  XWD: { brandId: 'chery', brandName: 'Chery (ADM Jizzakh)', country: 'O‘zbekiston', plant: 'ADM Jizzax Zavodi' },
  KMH: { brandId: 'hyundai', brandName: 'Hyundai', country: 'Janubiy Koreya' },
  KM8: { brandId: 'hyundai', brandName: 'Hyundai SUV', country: 'Janubiy Koreya' },
  KNA: { brandId: 'kia', brandName: 'Kia Motors', country: 'Janubiy Koreya' },
  KND: { brandId: 'kia', brandName: 'Kia Motors SUV', country: 'Janubiy Koreya' },
  XTA: { brandId: 'lada', brandName: 'Lada (AvtoVAZ)', country: 'Rossiya' },
  JT1: { brandId: 'toyota', brandName: 'Toyota', country: 'Yaponiya' },
  JTD: { brandId: 'toyota', brandName: 'Toyota', country: 'Yaponiya' },
  JTE: { brandId: 'toyota', brandName: 'Toyota SUV', country: 'Yaponiya' },
  JTM: { brandId: 'toyota', brandName: 'Toyota Crossover', country: 'Yaponiya' },
};

// UzAuto Motors (GM Uzbekistan) specific model descriptors (positions 4-8 or prefixes)
interface ModelRule {
  brandId: string;
  brandName: string;
  modelId: string;
  modelName: string;
  matcher: (vin: string) => boolean;
}

export const UZ_AUTO_MODEL_RULES: ModelRule[] = [
  // 1. Chevrolet Cobalt
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'cobalt',
    modelName: 'Cobalt',
    matcher: (v) =>
      v.startsWith('XWB4') ||
      v.startsWith('XWB5') ||
      v.startsWith('XWBBA') ||
      v.startsWith('XWBNA') ||
      v.startsWith('KL1S'),
  },
  // 2. Chevrolet Gentra / Lacetti
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'gentra',
    modelName: 'Gentra / Lacetti',
    matcher: (v) =>
      v.startsWith('XWB3') ||
      v.startsWith('XWBJA') ||
      (v.startsWith('KL1N') && (v.charAt(9) >= '8' || v.charAt(9) === 'A' || v.charAt(9) === 'B' || v.charAt(9) === 'C' || v.charAt(9) >= 'D')),
  },
  // 3. Daewoo Matiz (Specific XWB12 / XWBM before general XWB1)
  {
    brandId: 'daewoo',
    brandName: 'Daewoo',
    modelId: 'matiz',
    modelName: 'Matiz',
    matcher: (v) =>
      v.startsWith('XWB12') ||
      v.startsWith('XWBM') ||
      (v.startsWith('KL1M') && v.charAt(9) <= '9'),
  },
  // 4. Daewoo Nexia 1/2 (Specific XWB11 before general XWB1)
  {
    brandId: 'daewoo',
    brandName: 'Daewoo',
    modelId: 'nexia1-2',
    modelName: 'Nexia 1 / 2',
    matcher: (v) =>
      v.startsWith('XWB11') ||
      (v.startsWith('KL1N') && v.charAt(9) <= '7' && v.charAt(9) >= '1'),
  },
  // 5. Chevrolet Nexia 3 (T250)
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'nexia3',
    modelName: 'Nexia 3 (T250)',
    matcher: (v) =>
      (v.startsWith('XWB1') && !v.startsWith('XWB11') && !v.startsWith('XWB12')) ||
      v.startsWith('XWBMA') ||
      (v.startsWith('XWB') && v.slice(3, 6) === 'T25'),
  },
  // 4. Chevrolet Spark (M300)
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'spark',
    modelName: 'Spark',
    matcher: (v) =>
      v.startsWith('XWB2') ||
      v.startsWith('XWBTA') ||
      v.startsWith('KL1M'),
  },
  // 5. Chevrolet Damas / Labo
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'damas',
    modelName: 'Damas / Labo',
    matcher: (v) =>
      v.startsWith('XWB8') ||
      v.startsWith('XWB9') ||
      v.startsWith('XWBLA') ||
      v.startsWith('XWBDA'),
  },
  // 6. Chevrolet Tracker
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'tracker',
    modelName: 'Tracker',
    matcher: (v) =>
      v.startsWith('XWB7') ||
      v.startsWith('XWBKA') ||
      v.startsWith('KL1C'),
  },
  // 7. Chevrolet Onix
  {
    brandId: 'chevrolet',
    brandName: 'Chevrolet',
    modelId: 'onix',
    modelName: 'Onix',
    matcher: (v) =>
      v.startsWith('XWB6') ||
      v.startsWith('XWBCA'),
  },
  // 8. Daewoo Nexia 1/2
  {
    brandId: 'daewoo',
    brandName: 'Daewoo',
    modelId: 'nexia1-2',
    modelName: 'Nexia 1 / 2',
    matcher: (v) =>
      v.startsWith('XWB11') ||
      (v.startsWith('KL1N') && v.charAt(9) <= '7' && v.charAt(9) >= '1'),
  },
  // 9. Daewoo Matiz
  {
    brandId: 'daewoo',
    brandName: 'Daewoo',
    modelId: 'matiz',
    modelName: 'Matiz',
    matcher: (v) =>
      v.startsWith('XWB12') ||
      v.startsWith('XWBM'),
  },
  // 10. BYD Song Plus
  {
    brandId: 'byd',
    brandName: 'BYD',
    modelId: 'song-plus',
    modelName: 'Song Plus (DM-i / EV)',
    matcher: (v) => v.startsWith('LGX') && (v.includes('SONG') || v.slice(3, 7).includes('SP') || v.length === 17),
  },
  // 11. Kia K5 (ADM Jizzakh)
  {
    brandId: 'kia',
    brandName: 'Kia',
    modelId: 'k5',
    modelName: 'K5',
    matcher: (v) => (v.startsWith('XWW') || v.startsWith('KNA')) && (v.includes('K5') || v.slice(3, 6).includes('DL3')),
  },
  // 12. Kia Sportage (ADM Jizzakh)
  {
    brandId: 'kia',
    brandName: 'Kia',
    modelId: 'sportage',
    modelName: 'Sportage',
    matcher: (v) => (v.startsWith('XWW') || v.startsWith('KNAB') || v.startsWith('KND')) && v.includes('NQ5'),
  },
];

/**
 * Decodes a 17-character VIN code with special support for Uzbekistan models
 */
export function decodeVin(rawVin: string): DecodedVinResult {
  // 1. Sanitize input (remove spaces, hyphens, and invalid chars I, O, Q)
  const cleanVin = rawVin
    .toUpperCase()
    .replace(/[^A-HJ-NPR-Z0-9]/g, '')
    .slice(0, 17);

  if (cleanVin.length !== 17) {
    return {
      valid: false,
      cleanVin,
      error: `VIN kod 17 ta belgidan iborat bo‘lishi kerak (hozirda: ${cleanVin.length} ta)`,
    };
  }

  // 2. Decode Model Year from position 10 (index 9)
  const yearChar = cleanVin.charAt(9);
  const year = VIN_YEAR_MAP[yearChar];

  // 3. Match WMI from first 3 chars
  const wmi = cleanVin.slice(0, 3);
  const wmiInfo = WMI_MAP[wmi];

  // 4. Match specific model from rules
  const matchedRule = UZ_AUTO_MODEL_RULES.find((rule) => rule.matcher(cleanVin));

  if (matchedRule) {
    return {
      valid: true,
      cleanVin,
      year,
      brandId: matchedRule.brandId,
      brandName: matchedRule.brandName,
      modelId: matchedRule.modelId,
      modelName: matchedRule.modelName,
      country: wmiInfo?.country || 'O‘zbekiston',
      plant: wmiInfo?.plant,
    };
  }

  // Fallback if WMI is known but exact model sub-pattern is not matched
  if (wmiInfo) {
    return {
      valid: true,
      cleanVin,
      year,
      brandId: wmiInfo.brandId,
      brandName: wmiInfo.brandName,
      country: wmiInfo.country,
      plant: wmiInfo.plant,
    };
  }

  return {
    valid: true,
    cleanVin,
    year,
    country: 'Noma‘lum / Xorijiy',
  };
}
