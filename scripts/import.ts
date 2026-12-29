// Takes the tabs that Mertz arranged and sorts them: free ones that people can play go to songs/,
// and the ones that only you may have go to private/. It replaces the songs that it brings and leaves
// all others alone.
//
//   npm run import -- ~/dev/mertz/tmp/site/library
//
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LibraryIndex, Piece, TabData, Version } from '../src/library/types.ts';
import { ARRANGER } from '../src/library/credits.ts';
import { licenseOf } from '../src/library/licenses.ts';
import { tuningOf } from '../src/library/tuning.ts';
import { isWithdrawn, readJson, SONGS, type People, type SongFacts, type Sources, type Withdrawal } from './catalog.ts';

type Credit = Omit<SongFacts['source'], 'id'> & { source: string; owner?: string[] };

// PDMX has the number of each score on MuseScore, but not the name of whoever uploaded it.
const UNNAMED = ['a MuseScore user whom PDMX doesn’t name'];
const YOU = ['Only for you'];

// Past the end of Grade 8, where the exams stop.
const HARDEST = 8.5;
const DUET = ['duet-1', 'duet-2'];
const WITH_OTHERS = ['practice', ...DUET];
const OWN = 'private';

const [from] = process.argv.slice(2);
if (!from) throw new Error('Say where the library is: npm run import -- ~/dev/mertz/tmp/site/library');

const sources = readJson<Sources>('sources.json');
const credits = readJson<Record<string, Credit>>('credits.json');
const withdrawn = readJson<Withdrawal[]>('withdrawn.json');
// Slugs of free pieces that you want to keep to yourself anyway, one on each line.
const keeping = join(OWN, 'keep-private.txt');
const kept = existsSync(keeping) ? readFileSync(keeping, 'utf8').split('\n').filter(Boolean) : [];

const factsOf = (piece: Piece): SongFacts => {
  const { slug, measures, seconds, versions, use, source, tuning, ...facts } = piece;
  const tab = readJson<TabData>(join(from, (versions.find((one) => one.id === 'main') || versions[0]).data));
  const known = { ...facts, tuning: tuningOf(tab) };
  if (use === 'personal') {
    return { ...known, owner: { score: YOU, arrangement: YOU }, source: { name: source.name, license: source.license } };
  }
  const credit = credits[slug];
  if (!credit) throw new Error(`${slug} is from ${source.name}, and credits.json doesn’t say whose score it is`);
  const { source: id, owner, ...origin } = credit;
  return { ...known, owner: { score: owner || UNNAMED, arrangement: [ARRANGER] }, source: { id, ...origin } };
};

// The versions that people can play. Practice goes with the main one, and a duet needs both players.
const playable = ({ versions }: Piece): Version[] => {
  const fits = (id: string) => (versions.find((one) => one.id === id)?.grade ?? Infinity) < HARDEST;
  return versions.filter(({ id }) => (id === 'practice' ? fits('main') : DUET.includes(id) ? DUET.every(fits) : fits(id)));
};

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
  if (isWithdrawn({ slug: piece.slug, source: { ...facts.source, owner: facts.owner.score } }, sources, withdrawn)) count.gone += 1;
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
