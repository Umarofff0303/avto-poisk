import { z } from 'zod';
import credits from './vehicle-photo-credits.json';

type Photo = Omit<typeof credits[keyof typeof credits], 'yearFrom' | 'yearTo'>;
type LocalPhoto = Photo & { yearFrom?: number; yearTo?: number };
const verified: Readonly<Record<string, LocalPhoto>> = credits;
const cache = new Map<string, { until: number; task: Promise<Photo | null> }>();
const metadata = z.object({ value: z.string() });
const file = z.object({
  title: z.string(),
  imageinfo: z.array(z.object({
    thumburl: z.string().regex(/^https:\/\/(thumb|upload)\.wikimedia\.org\//),
    descriptionurl: z.string().regex(/^https:\/\/commons\.wikimedia\.org\//),
    extmetadata: z.object({ Artist: metadata, LicenseShortName: metadata, LicenseUrl: metadata }),
  })),
});
const categories: Record<string, string> = {
  'Chevrolet Onix': 'Chevrolet Onix (GEM) sedan',
  'Chevrolet Spark': 'Chevrolet Spark (M300)',
  'Chevrolet Tracker': 'Chevrolet Tracker (4th generation)',
  'Chevrolet Captiva': 'Chevrolet Captiva (first generation)',
  'Chevrolet Labo': 'Daewoo Labo',
  'Kia K5': 'Kia K5 (DL3)',
  'Toyota Camry': 'Toyota Camry (XV80)',
  'BYD Chazor': 'BYD Destroyer 05',
  'BYD Song Plus DM-i Champion': 'BYD Song Plus Champion Edition',
};

const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();

async function fromCommons(model: string, year?: number): Promise<Photo | null> {
  let category = categories[model] || model.replace(/^Li Auto L/, 'Li L').replace(/^Changan /, "Chang'an ");
  if (year && model === 'Chevrolet Tracker' && year < 2022) category = 'Chevrolet Tracker (3rd generation)';
  if (year && model === 'Toyota Camry' && year < 2024) category = year < 2021 ? 'Toyota Camry (XV70, 2017)' : 'Toyota Camry (XV70, 2021)';
  const params = new URLSearchParams({
    action: 'query', format: 'json', generator: 'categorymembers', gcmtitle: 'Category:' + category,
    gcmtype: 'file', gcmlimit: '24', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '500',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
  });
  const result = await fetch('https://commons.wikimedia.org/w/api.php?' + params, {
    headers: { 'User-Agent': 'AvtoPoisk/1.0 (https://github.com/Umarofff0303/avto-poisk)' },
    signal: AbortSignal.timeout(2000), redirect: 'error', cache: 'no-store',
  });
  if (!result.ok) return null;
  const data = await result.json();
  const names = [model, category.replace(/ \(.+\)$/, '')].map(normalize);
  const candidates: { score: number; photo: Photo }[] = [];
  for (const page of Object.values(data?.query?.pages || {})) {
    const parsed = file.safeParse(page);
    if (!parsed.success) continue;
    const { title, imageinfo: [image] } = parsed.data;
    if (!image || !/\.jpe?g$/i.test(title)) continue;
    const text = ' ' + normalize(title) + ' ';
    if (!names.some(name => text.includes(' ' + name + ' '))) continue;
    if (/\b(interior|rear|inside|engine|wheel|logo|back|dashboard|seat|and|detail|tail|cockpit|badge|crash|steering)\b/.test(text)) continue;
    if (year && !text.includes(' ' + year + ' ')) continue;
    const meta = image.extmetadata;
    const license = meta.LicenseShortName.value;
    const licenseUrl = meta.LicenseUrl.value.replace(/^http:/, 'https:');
    if (!/^(CC0|CC BY(-SA)? \d\.\d)$/.test(license) || !licenseUrl.startsWith('https://creativecommons.org/')) continue;
    const author = meta.Artist.value.replace(/<[^>]*>/g, '').trim();
    if (!author || author.length > 100) continue;
    const score = /\b(side|profile|profil|lateral)\b/.test(text) ? 3 : text.includes(' front ') ? 2 : 1;
    candidates.push({ score, photo: { imageUrl: image.thumburl, sourceUrl: image.descriptionurl, author, license, licenseUrl } });
  }
  return candidates.sort((a, b) => b.score - a.score)[0]?.photo || null;
}

export function vehiclePhoto(brand: string, name: string, year?: number) {
  const model = brand + ' ' + name;
  const keyName = model === 'Chevrolet Damas' && year && year < 2006 ? 'Chevrolet Damas 1997' : model;
  const local = verified[keyName];
  if (local && (!year || (local.yearFrom && local.yearTo && year >= local.yearFrom && year <= local.yearTo))) return local;
  const key = JSON.stringify([model, year]);
  const existing = cache.get(key);
  if (existing && existing.until > Date.now()) return existing.task;
  const oldest = cache.keys().next().value;
  if (cache.size >= 512 && oldest) cache.delete(oldest);
  const entry = { until: Date.now() + 3600000, task: fromCommons(model, year).catch(() => null) };
  cache.set(key, entry);
  void entry.task.then(photo => { if (!photo) entry.until = Date.now() + 60000; });
  return entry.task;
}
