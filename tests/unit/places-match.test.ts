import { describe, expect, it } from 'vitest';
import { childLevel, isDevanagari, normalizePlaceName } from '@/lib/places/normalize';
import { checkPlaceName, similarity } from '@/lib/places/match';

describe('normalizePlaceName (mirrors Postgres)', () => {
  it('folds spelling variants', () => {
    expect(normalizePlaceName('Chhatra')).toBe(normalizePlaceName('Chatra'));
    expect(normalizePlaceName('  PATTNA. ')).toBe('patna');
    expect(normalizePlaceName('Bhojpur')).toBe('bojpur');
    expect(normalizePlaceName('Seetamarhi')).toBe(normalizePlaceName('Sitamarhi'));
  });
  it('knows the level order', () => {
    expect(childLevel('district')).toBe('block');
    expect(childLevel('village')).toBeNull();
    expect(isDevanagari('आरा')).toBe(true);
  });
});

describe('checkPlaceName', () => {
  const villages = [
    { id: '1', name: 'Chatra', name_hi: 'चतरा' },
    { id: '2', name: 'Dhobaha', name_hi: 'धोबहा' },
    { id: '3', name: 'Koilwar', name_hi: 'कोइलवर' },
  ];
  it('treats spelling variants as the same place', () => {
    expect(checkPlaceName('Chhatra', villages)).toEqual({ kind: 'exact', place: villages[0] });
  });
  it('warns on near misses', () => {
    const r = checkPlaceName('Koilvar', villages);
    expect(r.kind === 'similar' || r.kind === 'borderline').toBe(true);
    if (r.kind !== 'new' && r.kind !== 'exact') expect(r.place.id).toBe('3');
  });
  it('matches Hindi against Hindi names', () => {
    expect(checkPlaceName('धोबहा', villages)).toMatchObject({ kind: 'exact' });
  });
  it('lets genuinely new places through', () => {
    expect(checkPlaceName('Naya Tola', villages)).toEqual({ kind: 'new' });
    expect(similarity('Chatra', 'Chatra')).toBe(1);
  });
});
