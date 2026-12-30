import type { Piece } from './types.ts';
import { licenseOf } from './licenses.ts';

export const ARRANGER = 'Brandon Weaver';
export const MERTZ = 'https://github.com/baweaver/mertz';
const FOR_GUITAR = 'The notes are the composer’s, except that easier versions leave some out. Frets and fingers are added.';
const CHANGES = 'The key, octaves and rhythms may differ from the score, notes are left out, and frets and fingers are added.';

export const people = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const licensed = (name: string) => {
  const url = licenseOf(name)?.url;
  return url ? `${name} (${url})` : name;
};

export const fullTitle = (piece: Piece) => (piece.opus ? `${piece.title}, ${piece.opus}` : piece.title);

// Which Mertz made a tab, so that an old one can be told from a new one. Older tabs don’t say.
export const madeWith = (version?: string) => {
  if (!version) return undefined;
  const number = version.replace(/\.pre$/, '');
  return version === number ? `Made with Mertz ${number}.` : `Made with a test version of Mertz ${number}.`;
};

// Who made what in a tab, and under which license: the title, the author, the source, the license and
// what was changed, as Creative Commons asks. It goes into every file that leaves the site.
export const creditLines = (piece: Piece, composer: string): string[] => {
  const { source } = piece;
  if (piece.use === 'personal') return [`${fullTitle(piece)}, by ${composer}.`, `${source.license}. Only for you: please don’t pass it on.`];
  return [
    `${fullTitle(piece)}, by ${composer}. ${piece.written_for_guitar ? 'Written for guitar. Tab' : 'Arranged for guitar'} by ${people(source.arranger)} with Mertz (${MERTZ}).`,
    `${piece.written_for_guitar ? 'Tab' : 'Arrangement'}: ${licensed(source.arrangement)}`,
    `Score: ${people(source.owner)}, ${source.name}, ${source.page || source.url}`,
    `Score license: ${licensed(source.license)}`,
    `Changes: ${piece.written_for_guitar ? FOR_GUITAR : CHANGES}`,
  ];
};
