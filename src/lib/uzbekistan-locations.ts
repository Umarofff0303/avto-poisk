/**
 * O‘zbekiston hududlari va yirik avto ehtiyot qismlari bozorlari uchun markaziy koordinatalar lug‘ati.
 * Hali aniq GPS nuqtasi kiritilmagan sotuvchilar xaritada bo‘sh qolmasligi uchun zaxira (fallback) sifatida xizmat qiladi.
 */

export interface LocationCoordinate {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  addressNote: string;
  aliases: string[];
}

export const UZBEKISTAN_LOCATIONS: Record<string, LocationCoordinate> = {
  // Toshkent shahar & viloyati bozorlari
  sergeli: {
    id: 'sergeli',
    name: 'Sergeli avtomobil bozori',
    region: 'Toshkent shahar',
    lat: 41.2235,
    lng: 69.2154,
    addressNote: 'Yangi Sergeli ko‘chasi, Sergeli tumani',
    aliases: ['sergeli', 'сергели', 'sergili', 'yangi sergeli', 'mashina bozor sergeli'],
  },
  farhod: {
    id: 'farhod',
    name: 'Farhod avtozapchast bozori',
    region: 'Toshkent shahar',
    lat: 41.2858,
    lng: 69.1763,
    addressNote: 'Farhod ko‘chasi, Uchtepa tumani',
    aliases: ['farhod', 'фарход', 'farxod', 'farhod bozor', 'farxod bozor'],
  },
  qoyliq: {
    id: 'qoyliq',
    name: 'Qo‘yliq zapchast bozori',
    region: 'Toshkent viloyati',
    lat: 41.2384,
    lng: 69.3361,
    addressNote: 'Toshkent halqa yo‘li, Bektemir tumani',
    aliases: ['qoyliq', 'qo‘yliq', 'куйлюк', 'kuyluk', 'qoylik'],
  },
  oqtepa: {
    id: 'oqtepa',
    name: 'Oq-tepa avtozapchast majmuasi',
    region: 'Toshkent shahar',
    lat: 41.2891,
    lng: 69.2132,
    addressNote: 'Chilonzor tumani, Oq-tepa maydoni',
    aliases: ['oqtepa', 'oq-tepa', 'актепа', 'oq tepa'],
  },

  // Andijon
  andijon: {
    id: 'andijon',
    name: 'Andijon mashina bozori (Bog‘i Shamol)',
    region: 'Andijon',
    lat: 40.7511,
    lng: 72.3614,
    addressNote: 'Bog‘i Shamol hududi, Andijon',
    aliases: ['andijon', 'андижан', 'andijan', 'bogi shamol', 'bog‘i shamol'],
  },

  // Samarqand
  samarqand: {
    id: 'samarqand',
    name: 'Samarqand mashina bozori',
    region: 'Samarqand',
    lat: 39.6742,
    lng: 66.9248,
    addressNote: 'Samarqand shahar avtomobil ehtiyot qismlari bozori',
    aliases: ['samarqand', 'самарканд', 'samarkand', 'samarqand avtobozor'],
  },

  // Farg‘ona
  fargona: {
    id: 'fargona',
    name: 'Farg‘ona avtomobil bozori',
    region: 'Farg‘ona',
    lat: 40.3842,
    lng: 71.7843,
    addressNote: 'Farg‘ona shahar avtomobil bozori',
    aliases: ['fargona', 'farg‘ona', 'фергана', 'fergana', 'fargona avtobozor'],
  },

  // Namangan
  namangan: {
    id: 'namangan',
    name: 'Namangan avtomobil bozori',
    region: 'Namangan',
    lat: 41.0025,
    lng: 71.6425,
    addressNote: 'Namangan shahar mashina bozori',
    aliases: ['namangan', 'наманган', 'namangan mashina', 'namangan avtobozor'],
  },

  // Buxoro
  buxoro: {
    id: 'buxoro',
    name: 'Buxoro mashina bozori',
    region: 'Buxoro',
    lat: 39.7747,
    lng: 64.4286,
    addressNote: 'Buxoro shahar mashina bozori',
    aliases: ['buxoro', 'бухара', 'bukhara', 'buxoro avtobozor'],
  },

  // Qashqadaryo (Qarshi)
  qarshi: {
    id: 'qarshi',
    name: 'Qarshi avtomobil bozori',
    region: 'Qashqadaryo',
    lat: 38.8606,
    lng: 65.7891,
    addressNote: 'Qarshi shahar avtomobil bozori',
    aliases: ['qarshi', 'карши', 'karshi', 'qashqadaryo'],
  },

  // Surxondaryo (Termiz)
  termiz: {
    id: 'termiz',
    name: 'Termiz avtomobil bozori',
    region: 'Surxondaryo',
    lat: 37.2285,
    lng: 67.2753,
    addressNote: 'Termiz shahar avtomobil ehtiyot qismlari majmuasi',
    aliases: ['termiz', 'термез', 'surxondaryo', 'surxondaryo avtobozor'],
  },

  // Xorazm (Urganch)
  urganch: {
    id: 'urganch',
    name: 'Urganch mashina bozori',
    region: 'Xorazm',
    lat: 41.5501,
    lng: 60.6315,
    addressNote: 'Urganch shahar avtomobil bozori',
    aliases: ['urganch', 'ургенч', 'urgench', 'xorazm', 'xorazm mashina'],
  },

  // Navoiy
  navoiy: {
    id: 'navoiy',
    name: 'Navoiy mashina bozori',
    region: 'Navoiy',
    lat: 40.1039,
    lng: 65.3688,
    addressNote: 'Navoiy shahar avtomobil bozori',
    aliases: ['navoiy', 'навои', 'navoi'],
  },

  // Jizzax
  jizzax: {
    id: 'jizzax',
    name: 'Jizzax mashina bozori',
    region: 'Jizzax',
    lat: 40.1250,
    lng: 67.8808,
    addressNote: 'Jizzax shahar mashina bozori',
    aliases: ['jizzax', 'джизак', 'djizzak'],
  },

  // Sirdaryo (Guliston)
  guliston: {
    id: 'guliston',
    name: 'Guliston avtomobil bozori',
    region: 'Sirdaryo',
    lat: 40.4983,
    lng: 68.7842,
    addressNote: 'Guliston shahar avtomobil ehtiyot qismlari bozori',
    aliases: ['guliston', 'гулистан', 'sirdaryo'],
  },

  // Qoraqalpog‘iston (Nukus)
  nukus: {
    id: 'nukus',
    name: 'Nukus avtomobil bozori',
    region: 'Qoraqalpog‘iston',
    lat: 42.4602,
    lng: 59.6166,
    addressNote: 'Nukus shahar mashina bozori',
    aliases: ['nukus', 'нукус', 'qoraqalpog‘iston', 'karakalpakstan'],
  },
};

/**
 * Berilgan manzil yoki viloyat nomi bo‘yicha O‘zbekistondagi eng mos bozor yoki markaz koordinatasini topadi.
 */
export function getFallbackCoordinates(
  addressOrRegion?: string | null
): { lat: number; lng: number; name: string; addressNote: string } {
  if (!addressOrRegion) {
    // Standart: Toshkent Sergeli avtobozori
    const sergeli = UZBEKISTAN_LOCATIONS.sergeli;
    return {
      lat: sergeli.lat,
      lng: sergeli.lng,
      name: sergeli.name,
      addressNote: sergeli.addressNote,
    };
  }

  const clean = addressOrRegion.toLowerCase();

  for (const loc of Object.values(UZBEKISTAN_LOCATIONS)) {
    for (const alias of loc.aliases) {
      if (clean.includes(alias)) {
        return {
          lat: loc.lat,
          lng: loc.lng,
          name: loc.name,
          addressNote: loc.addressNote,
        };
      }
    }
  }

  // Standart Toshkent
  const defaultLoc = UZBEKISTAN_LOCATIONS.sergeli;
  return {
    lat: defaultLoc.lat,
    lng: defaultLoc.lng,
    name: defaultLoc.name,
    addressNote: defaultLoc.addressNote,
  };
}
