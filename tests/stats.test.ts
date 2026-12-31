import { describe, expect, it } from 'vitest';
import { byLetter, lastName, shortName } from '../src/library/composers';
import { statsOf } from '../src/library/stats';
import type { LibraryIndex, Piece } from '../src/library/types';

const people = [
  { slug: 'robert', name: 'Robert Schumann', era: 'Romantic', region: 'Germany' },
  { slug: 'clara', name: 'Clara Schumann', era: 'Romantic', region: 'Germany' },
  { slug: 'strauss', name: 'Johann Strauss I', era: 'Romantic', region: 'Austria' },
  { slug: 'albeniz', name: 'Isaac Albéniz', era: 'Romantic', region: 'Spain' },
  { slug: 'nobody', name: 'Zed', era: 'Romantic', region: '' },
];

const piece = (slug: string, composer: string, grade: number, seconds: number) =>
  ({
    slug, title: slug, composer, key: 'A minor', tuning: { name: 'Standard', strings: [] }, measures: 8, seconds, use: 'any',
    source: { name: 'Mutopia', arrangement: 'CC BY 4.0' },
    versions: [
      { id: 'main', grade, techniques: { scale: 0.5 } },
      { id: 'practice', grade: 1, techniques: { barre: 1 } },
    ],
  }) as unknown as Piece;

const library = {
  audience: 'public', composers: people, eras: [], techniques: { scale: 'Scale runs', barre: 'Barres' },
  pieces: [piece('hard', 'robert', 9.2, 60), piece('easy', 'robert', 0.4, 90), piece('middle', 'clara', 4.6, 30)],
} as LibraryIndex;

describe('composers', () => {
  it('go by their last names', () => {
    expect(['Johann Strauss I', 'John Henry Hopkins Jr.', 'Zed'].map(lastName)).toEqual(['Strauss', 'Hopkins', 'Zed']);
  });

  it('are under letters without accents, and only if they have a piece', () => {
    const letters = byLetter(people.map((one) => ({ ...one, count: one.slug === 'nobody' ? 0 : 1 })));
    expect(letters.map((one) => [one.letter, one.composers.map((other) => other.slug)])).toEqual([
      ['A', ['albeniz']],
      ['S', ['clara', 'robert', 'strauss']],
    ]);
  });

  it('have both names where two share the last one', () => {
    expect(people.slice(0, 3).map((one) => shortName(one, people))).toEqual(['Robert Schumann', 'Clara Schumann', 'Strauss']);
  });
});

describe('statsOf', () => {
  const stats = statsOf(library);

  it('counts every piece once in each list', () => {
    [stats.grades, stats.byComposer, stats.keys, stats.eras, stats.sources, stats.licenses].forEach((rows) => {
      expect(rows.reduce((sum, one) => sum + one.count, 0)).toBe(3);
    });
    expect([stats.pieces, stats.tabs, stats.composers, stats.seconds]).toEqual([3, 6, 2, 180]);
  });

  it('puts grades from 1 to 8 and all above into nine rows', () => {
    expect(stats.grades.map((one) => one.count)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('leaves practice sheets out of the techniques', () => {
    expect(stats.techniques).toEqual([{ id: 'scale', name: 'Scale runs', count: 3 }]);
  });

  it('finds the records', () => {
    expect([stats.grade.least.slug, stats.grade.most.slug, stats.length.least.slug, stats.length.most.slug]).toEqual(['easy', 'hard', 'middle', 'easy']);
  });

  it('says nothing about hands that were not measured', () => {
    expect(stats.unready).toBeUndefined();
    expect(statsOf({ ...library, unready: ['hard'] }).unready).toBe(1);
  });
});
