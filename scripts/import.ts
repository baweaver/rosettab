// Takes the tabs that Mertz arranged and sorts them: free ones that people can play go to songs/,
// and the ones that only you may have go to private/. It replaces the songs that it brings and leaves
// all others alone.
//
//   npm run import -- ~/dev/mertz/tmp/site/library
//
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LibraryIndex, Piece, Version } from '../src/library/types.ts';
import { licenseOf } from '../src/library/licenses.ts';
import { readJson, SONGS, type People, type SongFacts, type Sources, type Withdrawal } from './catalog.ts';

type Credit = Omit<SongFacts['source'], 'id' | 'license'> & { source: string; license?: string };

// Past the end of Grade 8, where the exams stop.
const HARDEST = 8.5;
const DUET = ['duet-1', 'duet-2'];
const WITH_OTHERS = ['practice', ...DUET];
const OWN = 'private';
const SOURCES_BY_NAME: Record<string, string> = { 'OpenScore Lieder': 'openscore', PDMX: 'pdmx' };

const [from] = process.argv.slice(2);
if (!from) throw new Error('Say where the library is: npm run import -- ~/dev/mertz/tmp/site/library');

const sources = readJson<Sources>('sources.json');
const credits = readJson<Record<string, Credit>>('credits.json');
const withdrawn = readJson<Withdrawal[]>('withdrawn.json');
// Slugs of free pieces that you want to keep to yourself anyway, one on each line.
const keeping = join(OWN, 'keep-private.txt');
const kept = existsSync(keeping) ? readFileSync(keeping, 'utf8').split('\n').filter(Boolean) : [];

const factsOf = (piece: Piece): SongFacts => {
  const { slug, measures, seconds, versions, use, source, ...facts } = piece;
  if (use === 'personal') return { ...facts, source: { name: source.name, license: source.license } };

  const { source: named, license, ...credit } = credits[slug] || { source: SOURCES_BY_NAME[source.name] };
  if (!sources[named]) throw new Error(`${slug} is from ${source.name}, which isn’t in sources.json`);
  return { ...facts, source: { id: named, license: license || source.license, ...credit } };
};

// The versions that people can play. Practice goes with the main one, and a duet needs both players.
const playable = ({ versions }: Piece): Version[] => {
  const fits = (id: string) => (versions.find((one) => one.id === id)?.grade ?? Infinity) < HARDEST;
  return versions.filter(({ id }) => (id === 'practice' ? fits('main') : DUET.includes(id) ? DUET.every(fits) : fits(id)));
};

const isGone = (piece: Piece, facts: SongFacts) =>
  sources[facts.source.id || '']?.permission === 'withdrawn' ||
  withdrawn.some((one) => one.piece === piece.slug || (one.editor && facts.source.editors?.includes(one.editor)));

const write = (folder: string, piece: Piece, versions: Version[]) => {
  const target = join(folder, piece.slug);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, 'song.json'), `${JSON.stringify(factsOf(piece), null, 2)}\n`);
  versions.forEach((version) => {
    const { pdf, ...files } = version.files;
    [version.data, ...Object.values(files)].forEach((file) => copyFileSync(join(from, file), join(target, `${version.id}.${file.split('.').pop()}`)));
  });
};

const index = readJson<LibraryIndex>(join(from, 'index.json'));
const isPrivate = (piece: Piece) => piece.use === 'personal' || kept.includes(piece.slug);
const count = { open: 0, own: 0, hard: 0, gone: 0 };
const people: Record<string, Set<string>> = { [SONGS]: new Set(), [OWN]: new Set() };

index.pieces.forEach((piece) => {
  if (isPrivate(piece)) {
    write(OWN, piece, piece.versions);
    people[OWN].add(piece.composer);
    count.own += 1;
    return;
  }
  const facts = factsOf(piece);
  if (!licenseOf(facts.source.license)) throw new Error(`${piece.slug}: “${facts.source.license}” isn’t a license for a public page`);
  const versions = playable(piece);
  if (isGone(piece, facts)) count.gone += 1;
  else if (versions.every((one) => WITH_OTHERS.includes(one.id))) count.hard += 1;
  else {
    write(SONGS, piece, versions);
    people[SONGS].add(piece.composer);
    count.open += 1;
  }
});

// Adds the composers that aren't known yet.
const introduce = (path: string, wanted: Set<string>) => {
  const known = readJson<People>(path, { composers: [], eras: [] });
  const composers = [...known.composers, ...index.composers.filter((one) => wanted.has(one.slug) && !known.composers.some((other) => other.slug === one.slug))];
  const eras = [...known.eras, ...index.eras.filter((era) => composers.some((one) => one.era === era.name) && !known.eras.some((other) => other.name === era.name))];
  writeFileSync(path, `${JSON.stringify({ composers, eras }, null, 2)}\n`);
};
introduce('composers.json', people[SONGS]);
introduce(join(OWN, 'composers.json'), people[OWN]);

console.log(`${SONGS}/: ${count.open} pieces. Left out: ${count.hard} past Grade 8 in every version, ${count.gone} withdrawn.`);
console.log(`${OWN}/: ${count.own} pieces.`);
