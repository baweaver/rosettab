import { mainVersion } from './library';
import type { LibraryIndex, Piece } from './types';

export interface Share {
  id: string;
  name: string;
  count: number;
}

// How much of a version has to need a technique before it teaches it.
export const TEACHES = 0.25;

const PAST = 9;

const tally = <T>(list: T[], key: (one: T) => string | undefined): Map<string, number> =>
  list.reduce((counts, one) => {
    const name = key(one);
    return name ? counts.set(name, (counts.get(name) || 0) + 1) : counts;
  }, new Map<string, number>());

const most = (counts: Map<string, number>, name = (id: string) => id): Share[] =>
  Array.from(counts, ([id, count]) => ({ id, name: name(id), count })).sort((one, other) => other.count - one.count || one.name.localeCompare(other.name));

const gradeOf = (piece: Piece) => {
  const { grade } = mainVersion(piece);
  return grade >= 8.5 ? PAST : Math.max(1, Math.round(grade));
};

const extreme = (pieces: Piece[], value: (piece: Piece) => number) => ({
  least: pieces.reduce((one, other) => (value(other) < value(one) ? other : one)),
  most: pieces.reduce((one, other) => (value(other) > value(one) ? other : one)),
});

export const statsOf = (library: LibraryIndex) => {
  const { pieces } = library;
  const composer = new Map(library.composers.map((one) => [one.slug, one]));
  const graded = tally(pieces, (piece) => String(gradeOf(piece)));
  const taught = Object.entries(library.techniques || {}).map(([id, name]) => ({
    id,
    name,
    count: pieces.filter((piece) => piece.versions.some((one) => one.id !== 'practice' && (one.techniques?.[id] || 0) >= TEACHES)).length,
  }));
  return {
    pieces: pieces.length,
    composers: new Set(pieces.map((piece) => piece.composer)).size,
    tabs: pieces.reduce((sum, piece) => sum + piece.versions.length, 0),
    measures: pieces.reduce((sum, piece) => sum + piece.measures, 0),
    seconds: pieces.reduce((sum, piece) => sum + piece.seconds, 0),
    unready: library.unready?.length,
    grades: Array.from({ length: PAST }, (_, at) => ({
      id: String(at + 1),
      name: at + 1 === PAST ? 'Past Grade 8' : `Grade ${at + 1}`,
      count: graded.get(String(at + 1)) || 0,
    })),
    byComposer: most(tally(pieces, (piece) => piece.composer), (id) => composer.get(id)?.name || id),
    eras: most(tally(pieces, (piece) => composer.get(piece.composer)?.era)),
    regions: most(tally(pieces, (piece) => composer.get(piece.composer)?.region)),
    keys: most(tally(pieces, (piece) => piece.key)),
    tunings: most(tally(pieces, (piece) => piece.tuning.name)),
    techniques: taught.filter((one) => one.count > 0).sort((one, other) => other.count - one.count),
    sources: most(tally(pieces, (piece) => piece.source.name)),
    licenses: most(tally(pieces, (piece) => piece.source.arrangement)),
    grade: extreme(pieces, (piece) => mainVersion(piece).grade),
    length: extreme(pieces, (piece) => piece.seconds),
  };
};

export type Stats = ReturnType<typeof statsOf>;
