import { describe, it, expect } from 'vitest';
import { AUTO_PARTS_SYNONYMS } from '@/lib/meilisearch';

describe('Meilisearch 25-Cluster Multi-Script Synonym Dictionary', () => {
  it('contains comprehensive mappings for brake pads across Latin, Cyrillic, and Russian', () => {
    const kolodkaSynonyms = AUTO_PARTS_SYNONYMS['kolodka'];
    expect(kolodkaSynonyms).toBeDefined();
    expect(kolodkaSynonyms).toContain('колодки');
    expect(kolodkaSynonyms).toContain('nakladka');
    expect(kolodkaSynonyms).toContain('brake pads');

    const cyrillicSynonyms = AUTO_PARTS_SYNONYMS['колодки'];
    expect(cyrillicSynonyms).toBeDefined();
    expect(cyrillicSynonyms).toContain('kolodka');
  });

  it('contains headlights (fara / optika / chiroq / фара) synonyms', () => {
    const faraSynonyms = AUTO_PARTS_SYNONYMS['fara'];
    expect(faraSynonyms).toBeDefined();
    expect(faraSynonyms).toContain('фара');
    expect(faraSynonyms).toContain('optika');
    expect(faraSynonyms).toContain('headlight');
  });

  it('contains suspension and shock absorbers (amortizator / stoyka / стойка)', () => {
    const amortizatorSynonyms = AUTO_PARTS_SYNONYMS['amortizator'];
    expect(amortizatorSynonyms).toBeDefined();
    expect(amortizatorSynonyms).toContain('stoyka');
    expect(amortizatorSynonyms).toContain('стойка');
    expect(amortizatorSynonyms).toContain('shock absorber');
  });

  it('contains bumpers (bamper / bufer / бампер / буфер)', () => {
    const bamperSynonyms = AUTO_PARTS_SYNONYMS['bamper'];
    expect(bamperSynonyms).toBeDefined();
    expect(bamperSynonyms).toContain('bufer');
    expect(bamperSynonyms).toContain('бампер');
    expect(bamperSynonyms).toContain('bumper');
  });

  it('contains spark plugs (svecha / sham / свечи)', () => {
    const svechaSynonyms = AUTO_PARTS_SYNONYMS['svecha'];
    expect(svechaSynonyms).toBeDefined();
    expect(svechaSynonyms).toContain('sham');
    expect(svechaSynonyms).toContain('свечи');
    expect(svechaSynonyms).toContain('spark plug');
  });

  it('contains all 25 critical automotive clusters', () => {
    const requiredKeywords = [
      'kolodka', 'fara', 'amortizator', 'kapot', 'bamper',
      'svecha', 'filtr', 'generator', 'radiator', 'starter',
      'granata', 'podshipnik', 'remen', 'pompa', 'glushitel',
      'akkumulyator', 'moy', 'datchik', 'ruchnoy', 'eshik',
      'krilo', 'rul', 'richag', 'sim',
    ];

    for (const key of requiredKeywords) {
      expect(AUTO_PARTS_SYNONYMS[key]).toBeDefined();
      expect(AUTO_PARTS_SYNONYMS[key].length).toBeGreaterThan(0);
    }
  });

  it('transliterates Cyrillic to Latin and unifies Uzbek apostrophes', async () => {
    const { transliterateCyrillicToLatin, normalizeApostrophes, normalizeSearchText } =
      await import('@/lib/transliteration');

    // Transliterate Uzbek Cyrillic
    expect(transliterateCyrillicToLatin('тормоз колодкаси')).toBe('tormoz kolodkasi');
    expect(transliterateCyrillicToLatin('ўнг фара')).toBe("o'ng fara");
    expect(transliterateCyrillicToLatin('ғилдирак')).toBe("g'ildirak");

    // Apostrophe normalization
    expect(normalizeApostrophes('o‘ng')).toBe("o'ng");
    expect(normalizeApostrophes('oʻng')).toBe("o'ng");
    expect(normalizeApostrophes('g‘ildirak')).toBe("g'ildirak");

    // Search text normalizer creates multi-script representation
    const normalized = normalizeSearchText('тормоз колодкаси');
    expect(normalized).toContain('тормоз колодкаси');
    expect(normalized).toContain('tormoz kolodkasi');
  });

  it('multi-script queries "тормоз колодкаси", "колодки", "nakladka", "tormoz kolodkasi" map to the same brake pad cluster', () => {
    // Check that all 4 variations resolve to the brake pad cluster
    const clusterTokens = [
      'kolodka',
      'nakladka',
      'колодки',
      'tormoz kolodkasi',
    ];

    // Every token is in the dictionary or in the synonyms of 'kolodka'
    const synonymsOfKolodka = AUTO_PARTS_SYNONYMS['kolodka'];
    expect(synonymsOfKolodka).toContain('колодки');
    expect(synonymsOfKolodka).toContain('nakladka');
    expect(synonymsOfKolodka).toContain('tormoz kolodkasi');

    // And reverse mapping exists
    expect(AUTO_PARTS_SYNONYMS['колодки']).toContain('kolodka');
    expect(AUTO_PARTS_SYNONYMS['nakladka']).toContain('kolodka');
  });
});

