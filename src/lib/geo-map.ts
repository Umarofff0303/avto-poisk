export interface AutoMarket {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  description: string;
  aliases: string[];
}

/**
 * Pre-calibrated coordinates for major vehicle spare-part bazaars across Uzbekistan.
 */
export const UZBEKISTAN_AUTO_MARKETS: AutoMarket[] = [
  {
    id: 'sergeli',
    name: 'Sergeli avtomobil bozori',
    region: 'Toshkent shahar',
    lat: 41.2235,
    lng: 69.2154,
    description: 'Yangi Sergeli ko‘chasi, Sergeli / Yangihayot tumani',
    aliases: ['sergeli', 'сергели', 'sergili', 'yangi sergeli', 'mashina bozor sergeli'],
  },
  {
    id: 'farhod',
    name: 'Farhod bozori (Avtozapchast)',
    region: 'Toshkent shahar',
    lat: 41.2858,
    lng: 69.1763,
    description: 'Farhod ko‘chasi, Uchtepa tumani',
    aliases: ['farhod', 'фарход', 'farxod', 'farhod bozor', 'farxod bozor'],
  },
  {
    id: 'qoyliq',
    name: 'Qo‘yliq zapchast bozori',
    region: 'Toshkent viloyati',
    lat: 41.2384,
    lng: 69.3361,
    description: 'Toshkent halqa yo‘li, Bektemir tumani',
    aliases: ['qoyliq', 'qo‘yliq', 'куйлюк', 'kuyluk', 'qoylik'],
  },
  {
    id: 'oqtepa',
    name: 'Oq-tepa avtozapchast',
    region: 'Toshkent shahar',
    lat: 41.2891,
    lng: 69.2132,
    description: 'Chilonzor tumani, Oq-tepa maydoni',
    aliases: ['oqtepa', 'oq-tepa', 'актепа', 'oq tepa'],
  },
  {
    id: 'samarqand',
    name: 'Samarqand mashina bozori',
    region: 'Samarqand',
    lat: 39.6742,
    lng: 66.9248,
    description: 'Samarqand shahar avtomobil ehtiyot qismlari bozori',
    aliases: ['samarqand', 'самарканд', 'samarkand', 'samarqand avtobozor'],
  },
  {
    id: 'andijon',
    name: 'Andijon mashina bozori (Bog‘i Shamol)',
    region: 'Andijon',
    lat: 40.7511,
    lng: 72.3614,
    description: 'Bog‘i Shamol hududi, Andijon',
    aliases: ['andijon', 'андижан', 'andijan', 'bogi shamol', 'bog‘i shamol'],
  },
  {
    id: 'namangan',
    name: 'Namangan avtomobil bozori',
    region: 'Namangan',
    lat: 41.0025,
    lng: 71.6425,
    description: 'Namangan shahar mashina bozori',
    aliases: ['namangan', 'наманган', 'namangan mashina'],
  },
  {
    id: 'fargona',
    name: 'Farg‘ona avtomobil bozori',
    region: 'Farg‘ona',
    lat: 40.3842,
    lng: 71.7843,
    description: 'Farg‘ona shahar avtomobil bozori',
    aliases: ['fargona', 'farg‘ona', 'фергана', 'fergana'],
  },
  {
    id: 'buxoro',
    name: 'Buxoro mashina bozori',
    region: 'Buxoro',
    lat: 39.7747,
    lng: 64.4286,
    description: 'Buxoro shahar mashina bozori',
    aliases: ['buxoro', 'бухара', 'bukhara', 'buxoro avtobozor'],
  },
  {
    id: 'qarshi',
    name: 'Qarshi avtomobil bozori',
    region: 'Qashqadaryo',
    lat: 38.8606,
    lng: 65.7891,
    description: 'Qarshi shahar avtomobil bozori',
    aliases: ['qarshi', 'карши', 'karshi'],
  },
  {
    id: 'urganch',
    name: 'Urganch mashina bozori',
    region: 'Xorazm',
    lat: 41.5501,
    lng: 60.6315,
    description: 'Urganch shahar avtomobil bozori',
    aliases: ['urganch', 'ургенч', 'urgench', 'xorazm mashina'],
  },
  {
    id: 'nukus',
    name: 'Nukus avtomobil bozori',
    region: 'Qoraqalpog‘iston',
    lat: 42.4602,
    lng: 59.6166,
    description: 'Nukus shahar mashina bozori',
    aliases: ['nukus', 'нукус', 'qoraqalpoq mashina'],
  },
];

/**
 * Standard region coordinates for proximity fallback when seller coordinates are not exact.
 */
export const REGION_COORDINATES: Record<string, { lat: number; lng: number; marketName: string }> = {
  'Andijon': { lat: 40.7511, lng: 72.3614, marketName: 'Andijon mashina bozori (Bog‘i Shamol)' },
  'Toshkent shahar': { lat: 41.2235, lng: 69.2154, marketName: 'Sergeli avtomobil bozori' },
  'Toshkent viloyati': { lat: 41.2384, lng: 69.3361, marketName: 'Qo‘yliq zapchast bozori' },
  'Samarqand': { lat: 39.6742, lng: 66.9248, marketName: 'Samarqand mashina bozori' },
  'Farg‘ona': { lat: 40.3842, lng: 71.7843, marketName: 'Farg‘ona avtomobil bozori' },
  'Namangan': { lat: 41.0025, lng: 71.6425, marketName: 'Namangan avtomobil bozori' },
  'Buxoro': { lat: 39.7747, lng: 64.4286, marketName: 'Buxoro mashina bozori' },
  'Qashqadaryo': { lat: 38.8606, lng: 65.7891, marketName: 'Qarshi avtomobil bozori' },
  'Surxondaryo': { lat: 37.2285, lng: 67.2753, marketName: 'Termiz avtozapchast' },
  'Xorazm': { lat: 41.5501, lng: 60.6315, marketName: 'Urganch mashina bozori' },
  'Navoiy': { lat: 40.1039, lng: 65.3688, marketName: 'Navoiy mashina bozori' },
  'Jizzax': { lat: 40.1250, lng: 67.8808, marketName: 'Jizzax mashina bozori' },
  'Sirdaryo': { lat: 40.4983, lng: 68.7842, marketName: 'Guliston avtomobil bozori' },
  'Qoraqalpog‘iston': { lat: 42.4602, lng: 59.6166, marketName: 'Nukus avtomobil bozori' },
};

/**
 * Calculates geodesic distance between two coordinate points in kilometers (Haversine formula).
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (!isValidLatLng(lat1, lon1) || !isValidLatLng(lat2, lon2)) return 0;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Finds the nearest automobile market from given coordinates.
 */
export function findNearestMarket(
  lat: number,
  lng: number
): { market: AutoMarket; distanceKm: number } | null {
  if (!isValidLatLng(lat, lng)) return null;

  let nearest: AutoMarket | null = null;
  let minDistance = Infinity;

  for (const market of UZBEKISTAN_AUTO_MARKETS) {
    const d = calculateDistanceKm(lat, lng, market.lat, market.lng);
    if (d < minDistance) {
      minDistance = d;
      nearest = market;
    }
  }

  if (!nearest) return null;
  return { market: nearest, distanceKm: minDistance };
}

/**
 * Matches an address string against known Uzbekistan automobile bazaars.
 */
export function detectMarketFromAddress(address: string | null | undefined): AutoMarket | null {
  if (!address) return null;
  const clean = address.toLowerCase();

  for (const market of UZBEKISTAN_AUTO_MARKETS) {
    for (const alias of market.aliases) {
      if (clean.includes(alias)) {
        return market;
      }
    }
  }
  return null;
}

export interface ParsedCoordinates {
  lat: number;
  lng: number;
  source: 'direct' | 'yandex_url' | 'google_url' | 'market_preset' | 'region_preset';
  marketName?: string;
}

/**
 * Robustly parses coordinates from raw strings, coordinate pairs, or map URLs.
 * Eliminates invalid inputs and safely falls back to known auto-market coordinates.
 */
export function parseCoordinatesFromInput(
  input: string | null | undefined,
  fallbackAddress?: string | null
): ParsedCoordinates | null {
  if (!input && !fallbackAddress) return null;

  const raw = (input || '').trim();

  // 1. Direct coordinate format: "41.2235, 69.2154" or "41.2235 69.2154"
  const directMatch = raw.match(/^(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)$/);
  if (directMatch) {
    const lat = parseFloat(directMatch[1]);
    const lng = parseFloat(directMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'direct' };
    }
  }

  // 2. Google Maps URL: ?q=41.2235,69.2154 or ?query=41.2235,69.2154 or /@41.2235,69.2154
  const googleMatch = raw.match(/(?:[?&](?:q|query|ll)=|@)(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/);
  if (googleMatch) {
    const lat = parseFloat(googleMatch[1]);
    const lng = parseFloat(googleMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'google_url' };
    }
  }

  // 3. Yandex Maps URL: ll=69.2154%2C41.2235, pt=69.2154,41.2235, or whatshere[point]=69.2154,41.2235
  const yandexMatch = raw.match(
    /(?:[?&](?:ll|pt|whatshere(?:%5B|\[)point(?:%5D|\]))=)(-?\d{1,3}\.\d+)(?:%2C|,)(-?\d{1,2}\.\d+)/i
  );
  if (yandexMatch) {
    const lng = parseFloat(yandexMatch[1]);
    const lat = parseFloat(yandexMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'yandex_url' };
    }
  }

  // 4. Try matching against known auto markets via raw input or fallbackAddress
  const detectedMarket = detectMarketFromAddress(raw) || detectMarketFromAddress(fallbackAddress);
  if (detectedMarket) {
    return {
      lat: detectedMarket.lat,
      lng: detectedMarket.lng,
      source: 'market_preset',
      marketName: detectedMarket.name,
    };
  }

  // 5. Fallback to regional center
  const addressToTest = (fallbackAddress || raw).toLowerCase();
  for (const [regionKey, coords] of Object.entries(REGION_COORDINATES)) {
    if (addressToTest.includes(regionKey.toLowerCase())) {
      return {
        lat: coords.lat,
        lng: coords.lng,
        source: 'region_preset',
        marketName: coords.marketName,
      };
    }
  }

  return null;
}

/**
 * Validates geographic coordinate bounds.
 */
export function isValidLatLng(lat: number, lng: number): boolean {
  return !isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export interface MapNavigationUrls {
  yandexUrl: string;
  yandexWidgetUrl: string;
  yandexRouteUrl: string;
  yandexMobileScheme: string;
  googleUrl: string;
  openStreetMapUrl: string;
  embedMapUrl: string;
}

/**
 * Generates official 1:1 Yandex Maps Widget embed URL for seamless in-app map rendering.
 * @param zoom Zoom level (15 = District/Market area, 17 = Exact row/shop building, 19 = Close-up)
 */
export function getYandexMapWidgetUrl(params: {
  lat: number;
  lng: number;
  zoom?: number;
  markerText?: string | null;
}): string {
  const { lat, lng, zoom = 17 } = params;
  // pt format: longitude,latitude,pm2rdm (red point marker)
  return `https://yandex.uz/map-widget/v1/?ll=${lng.toFixed(6)}%2C${lat.toFixed(
    6
  )}&z=${zoom}&pt=${lng.toFixed(6)},${lat.toFixed(6)},pm2rdm&lang=uz_UZ`;
}

/** Generates a direct free Yandex Maps deep link without any paid JS Map API keys. */
export function buildYandexLocationUrl(params: {
  lat: number;
  lng: number;
  title?: string | null;
  zoom?: number;
}): string {
  const { lat, lng, title, zoom = 17 } = params;
  const label = encodeURIComponent(title || 'AvtoPoisk Do‘koni');
  return `https://yandex.uz/maps/?pt=${lng},${lat}&z=${zoom}&l=map&text=${label}`;
}

/**
 * Resolves the authoritative Yandex Maps URL for a store: preserves explicit Yandex share URLs
 * entered by the shopkeeper, or falls back to a clean pt=lng,lat Yandex Maps link.
 */
export function resolveStoreYandexUrl(params: {
  locationUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  title?: string | null;
  zoom?: number;
}): string | null {
  const rawUrl = params.locationUrl?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' && /(?:^|\.)yandex\.(uz|com|ru|by|kz)$/i.test(parsed.hostname)) {
        return parsed.toString();
      }
    } catch {
      /* Ignore non-URL strings (such as raw coordinate text) and use lat/lng below. */
    }
  }

  if (
    typeof params.latitude === 'number' &&
    typeof params.longitude === 'number' &&
    isValidLatLng(params.latitude, params.longitude)
  ) {
    return buildYandexLocationUrl({
      lat: params.latitude,
      lng: params.longitude,
      title: params.title,
      zoom: params.zoom,
    });
  }

  return null;
}

/**
 * Generates direct navigation and embedding URLs without requiring third-party API keys.
 */
export function getMapNavigationUrls(params: {
  lat: number;
  lng: number;
  title?: string | null;
  zoom?: number;
}): MapNavigationUrls {
  const { lat, lng, title, zoom = 17 } = params;

  return {
    yandexUrl: buildYandexLocationUrl({ lat, lng, title, zoom }),
    yandexWidgetUrl: getYandexMapWidgetUrl({ lat, lng, zoom, markerText: title }),
    yandexRouteUrl: `https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`,
    yandexMobileScheme: `yandexnavi://build_route_on_map?lat_to=${lat}&lon_to=${lng}`,
    googleUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    openStreetMapUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`,
    embedMapUrl: `https://www.openstreetmap.org/export/embed.html?bbox=${(lng - 0.005).toFixed(6)}%2C${(
      lat - 0.003
    ).toFixed(6)}%2C${(lng + 0.005).toFixed(6)}%2C${(lat + 0.003).toFixed(6)}&layer=mapnik&marker=${lat.toFixed(
      6
    )}%2C${lng.toFixed(6)}`,
  };
}

/**
 * Formats full physical store address in a standard readable format for Uzbekistan buyers.
 */
export function formatStoreLocation(params: {
  storeName?: string | null;
  marketName?: string | null;
  marketRow?: string | null;
  shopNumber?: string | null;
  marketAddress?: string | null;
  region?: string | null;
}): string {
  const parts: string[] = [];

  if (params.marketName) parts.push(params.marketName);
  if (params.marketRow) parts.push(params.marketRow);
  if (params.shopNumber) parts.push(params.shopNumber);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  if (params.marketAddress) {
    return params.marketAddress;
  }

  return params.region || 'O‘zbekiston';
}
