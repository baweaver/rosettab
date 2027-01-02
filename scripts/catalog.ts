import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Demand, LibraryComposer, LibraryEra, LibraryIndex, Piece, TabData, Version } from '../src/library/types.ts';
import { keyMoved } from '../src/library/keys.ts';
import { sameTuning, tuningOf, type Tuning } from '../src/library/tuning.ts';
import { arrangementLicense, licenseOf, needsCredit } from '../src/library/licenses.ts';

// Works out the index from the folders in songs/, so that a new song only needs a folder:
//
//   songs/grieg-arietta-op12-no1/song.json   what it is and where its score came from
//                                main.json   a tab that Mertz wrote, and others such as easy.json
//                                main.mid    files to download, if there are any

export const SONGS = 'songs';
const FACTS = 'song.json';
const DOWNLOADS = ['mxl', 'mid'];
const LABELS: Record<string, string> = {
  easy: 'Easy', main: 'Main', full: 'Full', practice: 'Practice', 'duet-1': 'Duet, guitar 1', 'duet-2': 'Duet, guitar 2',
};
const ORDER = Object.keys(LABELS);

export interface SongFacts {
  title: string;
  composer: string;
  opus?: string;
  translation?: string;
  key?: string;
  // From the lowest string to the highest. The build checks it against the tabs.
  tuning?: Tuning;
  note?: string;
  demand?: Demand;
  // For music that was written for guitar and isn't arranged.
  written_for_guitar?: boolean;
  // Who made the score, and who made the tab from it, by name.
  owner: { score: string[]; arrangement: string[] };
  source: { id?: string; name?: string; license: string; page?: string; typed_from?: string };
}

export interface SourceEntry {
  name: string;
  url: string;
  who: string;
  license: string;
  contact: string | null;
  permission: 'not asked' | 'asked' | 'granted' | 'withdrawn';
  [more: string]: unknown;
}
export type Sources = Record<string, SourceEntry>;

// What has to stay out: everything of an owner, a piece, or all that came from a website. A whole source
// says "withdrawn" in sources.json.
export interface Withdrawal {
  owner?: string;
  piece?: string;
  site?: string;
  on: string;
  why?: string;
}

export const readJson = <T>(path: string, missing?: T): T => {
  if (!existsSync(path) && missing !== undefined) return missing;
  return JSON.parse(readFileSync(path, 'utf8'));
};

const seconds = (tab: TabData) => {
  const end = tab.measures[tab.measures.length - 1].stop;
  return tab.tempos.reduce((sum, [at, bpm], index) => sum + (((tab.tempos[index + 1]?.[0] ?? end) - at) / tab.beat) * (60 / bpm), 0);
};

const labelOf = (id: string) => LABELS[id] || id[0].toUpperCase() + id.slice(1).replace(/-/g, ' ');

const place = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

type Names = Record<string, string>;

const versionOf = (tab: TabData, id: string, data: string, files: Version['files'], names: Names): Version => {
  const found = tab.insights?.techniques || [];
  found.forEach((one) => (names[one.id] = one.name));
  return {
    id, label: labelOf(id), difficulty: tab.difficulty, grade: tab.grade, mertz: tab.mertz, data, files,
    techniques: Object.fromEntries(found.map((one) => [one.id, one.share])),
  };
};

const sourceOf = (facts: SongFacts, sources: Sources): Piece['source'] => {
  const known = sources[facts.source.id || ''];
  const { license } = facts.source;
  return {
    ...facts.source,
    name: known?.name || facts.source.name || '',
    url: known?.url,
    owner: facts.owner?.score || [],
    arranger: facts.owner?.arrangement || [],
    arrangement: licenseOf(license) ? arrangementLicense(license) : license,
  };
};

const pieceOf = (folder: string, slug: string, sources: Sources, names: Names): Piece => {
  const here = readdirSync(join(folder, slug));
  const facts = readJson<SongFacts>(join(folder, slug, FACTS));
  const ids = here
    .filter((file) => file.endsWith('.json') && file !== FACTS)
    .map((file) => basename(file, '.json'))
    .sort((one, other) => place(one) - place(other) || one.localeCompare(other));
  if (ids.length === 0) throw new Error(`${folder}/${slug} has no tab. Put a .json in it that Mertz wrote.`);
  const tabs = ids.map((id) => readJson<TabData>(join(folder, slug, `${id}.json`)));
  const first = tabs[Math.max(0, ids.indexOf('main'))];
  const { owner, ...known } = facts;
  const tuning = tuningOf(first);
  if (facts.tuning && !sameTuning(facts.tuning, tuning)) {
    throw new Error(`${folder}/${slug}: song.json says ${facts.tuning.strings.join(' ')}, but the tab is for ${tuning.strings.join(' ')}`);
  }
  return {
    ...known,
    slug,
    key: facts.key || '',
    tuning,
    measures: first.measures.length,
    seconds: Math.round(seconds(first)),
    versions: ids.map((id, index) => {
      const files = DOWNLOADS.filter((kind) => here.includes(`${id}.${kind}`)).map((kind) => [kind, `${slug}/${id}.${kind}`]);
      const version = versionOf(tabs[index], id, `${slug}/${id}.json`, Object.fromEntries(files), names);
      const sharps = tabs[index].key - first.key;
      return facts.key && sharps !== 0 ? { ...version, key: keyMoved(facts.key, sharps) } : version;
    }),
    use: licenseOf(facts.source.license)?.use || 'personal',
    source: sourceOf(facts, sources),
  };
};

// A tab that lies in the folder by itself, straight from Mertz.
const loose = (folder: string, file: string, names: Names): Piece => {
  const tab = readJson<TabData>(join(folder, file));
  const slug = `own-${basename(file, '.json').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return {
    slug, title: tab.title || basename(file, '.json'), composer: 'your-own-songs', key: '', tuning: tuningOf(tab),
    measures: tab.measures.length, seconds: Math.round(seconds(tab)), versions: [versionOf(tab, 'main', file, {}, names)],
    use: 'personal', source: { name: 'Your own files', license: 'Your own copy', arrangement: 'Your own copy', owner: [], arranger: [] },
  };
};

// An easier piece for each of the first few techniques of a version, that is about it too.
const EASIER: [number, number] = [0.8, 4.5];
const ABOUT = 0.3;
const SUGGESTED = 3;
const MANY = 0.12;
const FAR = 0.05;

const suggested = (pieces: Piece[]): Piece[] => {
  const lessons = pieces.flatMap((piece) => piece.versions.filter((one) => ['easy', 'main'].includes(one.id)).map((version) => ({ piece, version })));
  const easierThan = (piece: Piece, version: Version) => {
    const used = new Set([piece.slug]);
    return Object.keys(version.techniques || {}).flatMap((technique) => {
      const worth = ({ version: one }: { version: Version }) =>
        one.techniques![technique] - MANY * Object.keys(one.techniques!).length - FAR * (version.grade - one.grade);
      const [best] = lessons
        .filter(({ piece: other, version: one }) => {
          const step = version.grade - Math.max(one.grade, 1);
          return !used.has(other.slug) && step >= EASIER[0] && step <= EASIER[1] && (one.techniques?.[technique] || 0) >= ABOUT;
        })
        .sort((one, other) => worth(other) - worth(one));
      if (!best) return [];
      used.add(best.piece.slug);
      return [{ technique, slug: best.piece.slug, version: best.version.id }];
    }).slice(0, SUGGESTED);
  };
  return pieces.map((piece) => ({
    ...piece,
    versions: piece.versions.map((one) => (one.id === 'practice' ? one : { ...one, easier: easierThan(piece, one) })),
  }));
};

const erasOf = (composers: LibraryComposer[], known: LibraryEra[]): LibraryEra[] => {
  const names = Array.from(new Set(composers.map((one) => one.era)));
  const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const first = known.filter((era, index) => names.includes(era.name) && known.findIndex((one) => one.name === era.name) === index);
  return [...first, ...names.filter((name) => !known.some((era) => era.name === name)).map((name) => ({ slug: slug(name), name, from: 0 }))];
};

export interface People {
  composers: LibraryComposer[];
  eras: LibraryEra[];
}

const UNKNOWN: People = { composers: [], eras: [] };
const YOU: LibraryComposer = { slug: 'your-own-songs', name: 'Your own songs', era: 'Your own', region: '' };

const hostOf = (url?: string) => (url && URL.canParse(url) ? new URL(url).hostname : '');

const isFrom = (site: string, { url, page, typed_from }: { url?: string; page?: string; typed_from?: string }) =>
  [url, page, typed_from].map(hostOf).some((host) => host === site || host.endsWith(`.${site}`));

type Origin = Pick<Piece['source'], 'id' | 'owner' | 'page' | 'typed_from'>;

export const isWithdrawn = ({ slug, source }: { slug: string; source: Origin }, sources: Sources, withdrawn: Withdrawal[]) => {
  const known = sources[source.id || ''];
  return (
    known?.permission === 'withdrawn' ||
    withdrawn.some(
      (one) =>
        one.piece === slug ||
        (one.owner && source.owner.includes(one.owner)) ||
        (one.site && isFrom(one.site, { url: known?.url, page: source.page, typed_from: source.typed_from }))
    )
  );
};

export const filesOf = (piece: Piece) => piece.versions.flatMap((one) => [one.data, ...Object.values(one.files)]);

const listed = (pieces: Piece[], people: People[], names: Names): LibraryIndex => {
  const known = [...people.flatMap((one) => one.composers), YOU];
  const composers = Array.from(new Set(pieces.map((piece) => piece.composer))).map(
    (slug) => known.find((one) => one.slug === slug) || { slug, name: slug.split('-').map(labelOf).join(' '), era: 'Other', region: '' }
  );
  return {
    audience: pieces.some((piece) => piece.use === 'personal') ? 'local' : 'public',
    composers,
    eras: erasOf(composers, people.flatMap((one) => one.eras)),
    techniques: names,
    pieces: suggested(pieces),
  };
};

const isFolder = (path: string) => existsSync(path) && statSync(path).isDirectory();
const songsIn = (folder: string) => readdirSync(folder).filter((name) => existsSync(join(folder, name, FACTS))).sort();

const readFolder = (folder: string, sources: Sources, names: Names) => songsIn(folder).map((slug) => pieceOf(folder, slug, sources, names));

// Everything in songs/, without what somebody took back. own is a folder with songs that only you may
// have, and a build never gives it.
export const readLibrary = ({ folder = SONGS, sources, withdrawn, own }: { folder?: string; sources: Sources; withdrawn: Withdrawal[]; own?: string }): LibraryIndex => {
  const names: Names = {};
  const open = readFolder(folder, sources, names).filter((piece) => !isWithdrawn(piece, sources, withdrawn));
  const people = [readJson<People>('composers.json', UNKNOWN)];
  if (!own || !isFolder(own)) return listed(open, people, names);

  const tabs = readdirSync(own).filter((file) => file.endsWith('.json') && file !== 'composers.json');
  const mine = [...readFolder(own, sources, names), ...tabs.map((file) => loose(own, file, names))];
  people.push(readJson<People>(join(own, 'composers.json'), UNKNOWN));
  const added = mine.filter((piece) => !open.some((other) => other.slug === piece.slug));
  // Whatever its license says, a song from this folder is only for you.
  return listed([...open, ...added.map((piece) => ({ ...piece, use: 'personal' as const }))], people, names);
};

const missingLink = ({ source }: Piece) => needsCredit(source.license) && !(source.name && (source.page || source.url));

// Everything that keeps a library from being public, for people to read. None is the only good answer.
export const problems = (index: LibraryIndex, sources: Sources): string[] =>
  index.pieces.flatMap((piece) => {
    const { source } = piece;
    return [
      !licenseOf(source.license) && `${piece.slug}: “${source.license}” isn’t a license for a public page`,
      licenseOf(source.license) && piece.use === 'personal' && `${piece.slug}: it is only for you`,
      !sources[source.id || ''] && `${piece.slug}: its source “${source.id || ''}” isn’t in sources.json`,
      !source.owner.length && `${piece.slug}: owner.score doesn’t say who made the score`,
      !source.arranger.length && `${piece.slug}: owner.arrangement doesn’t say who made the tab`,
      missingLink(piece) && `${piece.slug}: ${source.license} needs a link to the score`,
    ].filter((one): one is string => Boolean(one));
  });
