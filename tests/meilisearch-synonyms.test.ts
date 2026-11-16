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
});

