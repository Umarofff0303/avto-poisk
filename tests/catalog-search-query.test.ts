import { describe, expect, it } from 'vitest';
import { buildCatalogSearchWhere } from '@/lib/catalog-search-query';
import { buildCatalogDatabaseWhere } from '@/lib/catalog-search-service';

describe('shared catalog search query', () => {
  it('requires each query word while allowing each word to match product fields', () => {
    const where = buildCatalogSearchWhere('Cobalt fara');
    const clauses = where.AND as any[];
    expect(clauses).toHaveLength(2);
    expect(clauses[0]).toHaveProperty('OR');
    expect(clauses[1]).toHaveProperty('OR');
  });

  it('includes Cyrillic and Latin spellings for the same search word', () => {
    const where = buildCatalogSearchWhere('фара');
    const clauses = where.AND as any[];
    const variants = clauses[0].OR as Array<Record<string, unknown>>;
    const serialized = JSON.stringify(variants);
    expect(serialized).toContain('фара');
    expect(serialized).toContain('fara');
  });

  it('merges shared text clauses with existing region and status filters', () => {
    const where = buildCatalogDatabaseWhere('Cobalt fara', { seller: { region: { contains: 'Andijon' } } });
    expect(where.status).toBe('ACTIVE');
    expect(where.seller).toEqual({ region: { contains: 'Andijon' } });
    expect(where.AND).toHaveLength(2);
  });

  it('returns no text predicate for an empty query', () => {
    expect(buildCatalogSearchWhere('   ')).toEqual({});
  });

  it('expands Uzbek auto-parts synonyms, colloquial typos, car Cyrillic, and OEM hyphens', () => {
    const strutWhere = JSON.stringify(buildCatalogSearchWhere('кобальт амартизатор'));
    expect(strutWhere).toContain('cobalt');
    expect(strutWhere).toContain('amortizator');
    expect(strutWhere).toContain('stoyka');

    const bumperWhere = JSON.stringify(buildCatalogSearchWhere('bufer chiroq'));
    expect(bumperWhere).toContain('bamper');
    expect(bumperWhere).toContain('fara');

    const oemWhere = JSON.stringify(buildCatalogSearchWhere('9647-3229'));
    expect(oemWhere).toContain('9647-3229');
    expect(oemWhere).toContain('96473229');
  });
});
