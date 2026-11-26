import { normalizeApostrophes, transliterateCyrillicToLatin } from '@/lib/transliteration';

/**
 * Multi-script automotive synonym dictionary across Uzbek Latin, Uzbek Cyrillic,
 * Russian, and English terms (shared by Meilisearch config and DB fallback search).
 */
export const AUTO_PARTS_SYNONYMS: Record<string, string[]> = {
  // 1. Tormoz kolodkalari / Brake pads
  kolodka: ['kalodka', 'nakladka', 'колодки', 'колодка', 'тормозные колодки', 'tormoz kolodkasi', 'brake pads'],
  kalodka: ['kolodka', 'nakladka', 'колодки', 'колодка', 'тормозные колодки', 'brake pads'],
  колодки: ['kolodka', 'kalodka', 'nakladka', 'колодка', 'тормозные колодки', 'brake pads'],
  nakladka: ['kolodka', 'kalodka', 'колодки', 'накладка', 'brake pads'],

  // 2. Fara / Faralar / Chiroq / Headlights
  fara: ['faralar', 'optika', 'chiroq', 'фара', 'фары', 'оптика', 'headlight', 'headlamp'],
  chiroq: ['fara', 'faralar', 'optika', 'фара', 'фары', 'оптика', 'headlight'],
  фара: ['fara', 'faralar', 'optika', 'chiroq', 'фары', 'оптика', 'headlight'],
  optika: ['fara', 'faralar', 'chiroq', 'оптика', 'фары', 'headlight'],

  // 3. Amortizator / Amartizator / Stoyka / Shock absorbers
  amortizator: ['amartizator', 'stoyka', 'stoika', 'амортизатор', 'амартизатор', 'стойка', 'стойки', 'shock absorber', 'strut'],
  amartizator: ['amortizator', 'stoyka', 'stoika', 'амортизатор', 'стойка', 'shock absorber'],
  stoyka: ['amortizator', 'amartizator', 'амортизатор', 'стойка', 'стойки', 'strut'],
  амортизатор: ['amortizator', 'amartizator', 'stoyka', 'стойка', 'стойки', 'shock absorber'],
  стойка: ['amortizator', 'amartizator', 'stoyka', 'амортизатор', 'стойки', 'strut'],

  // 4. Kapot / Hood
  kapot: ['kaput', 'капот', 'kapotlar', 'hood', 'bonnet'],
  капот: ['kapot', 'kaput', 'kapotlar', 'hood', 'bonnet'],

  // 5. Bamper / Bufer / Bumper
  bamper: ['bufer', 'bumper', 'бампер', 'буфер'],
  бампер: ['bamper', 'bufer', 'буфер', 'bumper'],
  bufer: ['bamper', 'бампер', 'буфер', 'bumper'],

  // 6. Svecha / Sham / Spark plugs
  svecha: ['sham', 'svechalar', 'свечи', 'свеча', 'свеча зажигания', 'uchqun sham', 'spark plug'],
  sham: ['svecha', 'svechalar', 'свечи', 'свеча', 'spark plug'],
  свечи: ['svecha', 'sham', 'svechalar', 'свеча', 'spark plug'],

  // 7. Filtrlar / Filters
  filtr: ['filter', 'фильтр', 'фильтры', 'moy filtri', 'havo filtri', 'salon filtri', 'oil filter', 'air filter'],
  фильтр: ['filtr', 'filter', 'фильтры', 'oil filter', 'air filter'],

  // 8. Generator / Dinamo / Alternator
  generator: ['dinamo', 'генератор', 'динамо', 'alternator'],
  генератор: ['generator', 'dinamo', 'динамо', 'alternator'],
  dinamo: ['generator', 'генератор', 'динамо', 'alternator'],

  // 9. Radiator / Cooler
  radiator: ['радиатор', 'radiyator', 'sovutgich', 'radiator', 'cooler'],
  радиатор: ['radiator', 'radiyator', 'sovutgich', 'radiator'],

  // 10. Starter
  starter: ['стартер', 'starter', 'starter motor'],
  стартер: ['starter', 'starter motor'],

  // 11. Shrus / Granata / CV Joint
  granata: ['shrus', 'граната', 'шрус', 'гранаты', 'cv joint'],
  shrus: ['granata', 'шрус', 'граната', 'гранаты', 'cv joint'],
  шрус: ['shrus', 'granata', 'граната', 'cv joint'],
  граната: ['granata', 'shrus', 'шрус', 'cv joint'],

  // 12. Tormoz diski / Brake disc
  'tormoz diski': ['tormoznoy disk', 'диск тормозной', 'тормозные диски', 'brake disc', 'rotor'],
  диск: ['tormoz diski', 'диски', 'gildirak diski', 'wheel rim', 'brake disc'],

  // 13. Stupitsa / Podshipnik / Bearing
  podshipnik: ['stupitsa', 'подшипник', 'ступица', 'bearing', 'hub'],
  stupitsa: ['podshipnik', 'ступица', 'подшипник', 'wheel hub'],
  подшипник: ['podshipnik', 'stupitsa', 'ступица', 'bearing'],

  // 14. Remen / Kamar / Timing belt
  remen: ['kamar', 'ремень', 'ремень грм', 'grm remen', 'timing belt', 'belt'],
  ремень: ['remen', 'kamar', 'ремень грм', 'timing belt'],
  grm: ['ремень грм', 'grm remen', 'timing belt', 'грм'],

  // 15. Pompa / Suv nasosi / Water pump
  pompa: ['suv nasosi', 'помпа', 'водяной насос', 'water pump'],
  помпа: ['pompa', 'suv nasosi', 'водяной насос', 'water pump'],

  // 16. Glushitel / Truba / Exhaust
  glushitel: ['truba', 'глушитель', 'выхлопная труба', 'exhaust', 'muffler'],
  глушитель: ['glushitel', 'truba', 'выхлопная труба', 'exhaust'],

  // 17. Akkumulyator / Battery
  akkumulyator: ['akumlyator', 'akb', 'аккумулятор', 'акб', 'battery'],
  аккумулятор: ['akkumulyator', 'akumlyator', 'акб', 'battery'],

  // 18. Motor moyi / Engine oil
  moy: ['motor moyi', 'масло', 'моторное масло', 'engine oil'],
  масло: ['moy', 'motor moyi', 'моторное масло', 'engine oil'],

  // 19. Datchik / Sensor
  datchik: ['sensor', 'датчик', 'сенсор', 'sensor'],
  датчик: ['datchik', 'sensor', 'сенсор', 'sensor'],

  // 20. Ruchnoy / Qol tormozi / Handbrake
  ruchnoy: ['qol tormozi', 'ручник', 'стояночный тормоз', 'handbrake'],
  ручник: ['ruchnoy', 'qol tormozi', 'стояночный тормоз', 'handbrake'],

  // 21. Eshik / Dver / Door
  eshik: ['dver', 'дверь', 'двери', 'door'],
  дверь: ['eshik', 'dver', 'двери', 'door'],

  // 22. Krilo / Qanot / Fender
  krilo: ['qanot', 'крыло', 'крылья', 'fender', 'wing'],
  крыло: ['krilo', 'qanot', 'крылья', 'fender'],

  // 23. Rul / Rul chambaragi / Steering wheel
  rul: ['руль', 'рулевое колесо', 'steering wheel', 'rul kalonkasi'],
  руль: ['rul', 'рулевое колесо', 'steering wheel'],

  // 24. Richag / Tyaga / Control arm
  richag: ['tyaga', 'рычаг', 'тяга', 'рычаги', 'control arm', 'wishbone'],
  рычаг: ['richag', 'tyaga', 'тяга', 'control arm'],

  // 25. Akkumulyator klemma / Simlar / Wiring
  sim: ['provod', 'проводка', 'провод', 'wiring', 'cable'],
  проводка: ['sim', 'provod', 'провод', 'wiring'],
};

const VEHICLE_PHONETIC_ALIASES: Record<string, string[]> = {
  kobalt: ['cobalt'],
  cobalt: ['kobalt'],
  lasetti: ['lacetti'],
  lacetti: ['lasetti'],
  jentira: ['gentra'],
  jentra: ['gentra'],
  gentra: ['jentra'],
  neksiya: ['nexia'],
  nexia: ['neksiya'],
  traker: ['tracker'],
  tracker: ['traker'],
  oniks: ['onix'],
  onikis: ['onix'],
  shevrolet: ['chevrolet'],
  chevrolet: ['shevrolet'],
  deu: ['daewoo'],
  kiya: ['kia'],
  xyunday: ['hyundai'],
  hyunday: ['hyundai'],
  kaptiva: ['captiva'],
  captiva: ['kaptiva'],
};

/**
 * Expands a single search token into Cyrillic/Latin variants, Uzbek auto-parts synonyms,
 * car-model phonetic spellings, and separator-free OEM forms for DB fallback search.
 */
export function expandSearchTermVariants(rawTerm: string): string[] {
  const trimmed = normalizeApostrophes(rawTerm.trim().toLowerCase());
  if (!trimmed) return [];

  const variants = new Set<string>([trimmed]);
  const transliterated = transliterateCyrillicToLatin(trimmed).toLowerCase();
  if (transliterated && transliterated !== trimmed) {
    variants.add(transliterated);
  }

  // Strip delimiters for OEM / part numbers containing digits (e.g. "9647-3229" -> "96473229")
  if (/\d/.test(trimmed) && /[-/\s.]/.test(trimmed)) {
    const compact = trimmed.replace(/[-/\s.]+/g, '');
    if (compact.length >= 4) variants.add(compact);
  }

  for (const seed of Array.from(variants)) {
    const synList = AUTO_PARTS_SYNONYMS[seed];
    if (synList) {
      for (const candidate of synList) {
        const clean = normalizeApostrophes(candidate.trim().toLowerCase());
        // Single tokens match cleanly across partial DB columns without multi-word bloat.
        if (clean && !clean.includes(' ')) {
          variants.add(clean);
        }
      }
    }

    const carAliases = VEHICLE_PHONETIC_ALIASES[seed];
    if (carAliases) {
      for (const alias of carAliases) variants.add(alias);
    }
  }

  return Array.from(variants).slice(0, 12);
}
