import { refresh } from './refresh';
import { LibraryComposer, LibraryIndex, Piece, TabData } from './types';

const ROOT = `${import.meta.env.BASE_URL}songs`;

// Each build has an index with a name of its own, so that a page never gets the one of another build.
const BUILD: string = import.meta.env.VITE_BUILD || '';
const INDEX = BUILD ? `index.${BUILD}.json` : 'index.json';

let index: Promise<LibraryIndex> | null = null;
const tabs = new Map<string, Promise<TabData>>();

const getJson = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${ROOT}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

export const loadIndex = (): Promise<LibraryIndex> => {
  if (!index) {
    index = getJson<LibraryIndex>(INDEX).catch((error) => {
      index = null;
      if (BUILD) refresh();
      throw error;
    });
  }
  return index;
};

export const loadTab = (path: string): Promise<TabData> => {
  const known = tabs.get(path);
  if (known) return known;

  const loading = getJson<TabData>(BUILD ? `${path}?v=${BUILD}` : path);
  tabs.set(path, loading);
  loading.catch(() => tabs.delete(path));
  return loading;
};

export const fileUrl = (path: string) => `${ROOT}/${path}`;

export const mainVersion = (piece: Piece) =>
  piece.versions.find((version) => version.id === 'main') || piece.versions[0];

export const composerOf = (library: LibraryIndex, piece: Piece): LibraryComposer | undefined =>
  library.composers.find((composer) => composer.slug === piece.composer);

// Letters without their accents, so that "Traumerei" finds "Träumerei".
export const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[‘’]/g, "'");

export const gradeName = (grade: number) => {
  if (grade < 8.5) return `Grade ${Math.max(1, Math.round(grade))}`;
  return 'Past Grade 8';
};

// How hard a tab is for the hands, in a word. Of 299 guitar pieces that examination boards have graded,
// most at Grades 1 and 2 are below the first number, most at Grade 3 below the second, and three in four
// at Grade 7 below the third.
const STRAINS: [number, string][] = [
  [2, 'Easy'],
  [3, 'Moderate'],
  [4.3, 'Demanding'],
];

export const strainName = (hands: number) => (STRAINS.find(([most]) => hands < most) || [0, 'Very demanding'])[1];

// Why a tab has its grade: for how much there is to learn, for what the hands have to do, or for both.
export const reasonFor = (grade: number, hands: number, learn: number) => {
  const much = `there are ${learn} different notes to learn`;
  if (grade >= 6.5 && hands < 3.6) return `The grade is high because ${much}. For the hands alone it is easier than that.`;
  if (grade < 5.5 && hands >= 3.6) return 'There isn’t much to learn, but what there is asks a lot of the hands.';
  return grade >= 6.5 ? `The grade is high because ${much}, and they ask a lot of the hands.` : undefined;
};

export const USES = {
  any: { label: 'Free for any use', about: 'You may share, change and sell these, with credit.' },
  noncommercial: {
    label: 'Non-commercial',
    about: 'You may share and change these with credit and under the same license, but not earn money with them.',
  },
  personal: {
    label: 'Only for you',
    about: 'Copyrighted, or allowed for personal use only. They are on this computer and never part of a public page.',
  },
};

export const duration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

// German without its own letters: Erlkoenig for Erlkönig.
const spelledOut = (text: string) => text.replace(/[äöüÄÖÜ]/g, (letter) => `${plain(letter)}e`);

// What a search looks through.
export const searchText = (piece: Piece, composer?: string) =>
  plain([piece.title, spelledOut(piece.title), piece.translation, piece.opus, composer].filter(Boolean).join(' '));
