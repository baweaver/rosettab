// What the site knows: an index of every piece, which scripts/catalog.ts works out from songs/, and the
// tabs that Mertz wrote.

import type { Tuning } from './tuning.ts';

export interface Version {
  id: string;
  label: string;
  difficulty: number;
  grade: number;
  // The version of Mertz that made it.
  mertz?: string;
  // If it isn't in the key of the main version.
  key?: string;
  data: string;
  // Technique => the share of the measures that need it.
  techniques?: { [id: string]: number };
  // Easier versions of other pieces that are about the same technique.
  easier?: { technique: string; slug: string; version: string }[];
  files: { [kind: string]: string };
}

export interface Piece {
  slug: string;
  title: string;
  // What its score calls it, if people know it by another name.
  translation?: string;
  composer: string;
  opus?: string;
  key: string;
  tuning: Tuning;
  // Something a player should know, such as where the frets come from.
  note?: string;
  measures: number;
  seconds: number;
  versions: Version[];
  demand?: Demand;
  // The composer wrote it for guitar, so the main version is what they wrote.
  written_for_guitar?: boolean;
  // Who may use it: anyone, only sites that aren't commercial, or only you.
  use: 'any' | 'noncommercial' | 'personal';
  source: Source;
}

// Where the score came from. arrangement is the license of the tab itself.
export interface Source {
  // Its entry in sources.json, for all but your own songs.
  id?: string;
  name: string;
  url?: string;
  // The score itself, if it has a page of its own.
  page?: string;
  // Who made the score, and who made the tab.
  owner: string[];
  arranger: string[];
  // The copy on another site that the score was made from.
  typed_from?: string;
  license: string;
  arrangement: string;
}

export interface LibraryComposer {
  slug: string;
  name: string;
  born?: number;
  died?: number;
  era: string;
  region: string;
}

export interface LibraryEra {
  slug: string;
  name: string;
  from: number;
  to?: number;
  about?: string;
}

export interface LibraryIndex {
  // A public page never has pieces that are only for you.
  audience: 'local' | 'public';
  composers: LibraryComposer[];
  eras: LibraryEra[];
  // What each technique is called.
  techniques?: { [id: string]: string };
  // Pieces whose main version asks too much of a hand, where that was measured.
  unready?: string[];
  pieces: Piece[];
}

export interface Note {
  string: number;
  fret: number;
  pitch: number;
  stop: number;
  label?: string;
  finger?: number;
  pluck?: string;
  tune?: boolean;
  // How the left hand plays it by itself: hammer-on or pull-off.
  slur?: string;
}

export interface Step {
  at: number;
  notes: Note[];
}

export interface Measure {
  number: number;
  start: number;
  stop: number;
  meter: [number, number];
}

export interface Technique {
  id: string;
  name: string;
  share: number;
  places: number[][];
  pattern?: string;
  why: string;
  practice: string;
}

export interface Insights {
  techniques: Technique[];
  ideas: string[];
  plan: string[];
}

// How hard the original is for its own player, and how hard a tab may be to match it.
export interface Demand {
  level: number;
  grade: number;
  ceiling: number;
}

export interface Effort {
  hands: number;
  grade: number;
  notes: number;
  // Notes that are new, since much of a piece comes back.
  learn: number;
  speed: number;
  barres: number;
  highest: number;
  // Empty if the tune isn't known.
  musicality: { score?: number; form?: number; tune?: number; rhythm?: number; sound?: number; questions?: Record<string, number> };
  // For the hands, one for each measure.
  bars: number[];
}

export interface Shape {
  character: 'bright' | 'mellow' | 'stormy' | 'somber';
  // Ticks.
  phrases: number[];
}

export interface TabData {
  // The version of Mertz that made it, such as 0.5.0. One with .pre was on its way to that version.
  mertz?: string;
  // What a player shapes it by, worked out by mertz.
  shape?: Shape;
  effort?: Effort;
  insights?: Insights;
  title: string;
  beat: number;
  tuning: number[];
  capo: number;
  key: number;
  // Where the key changes, if that is known: a tick and the sharps, or the flats below 0.
  keys?: [number, number][];
  // From one tick to another on a string: struck once, then with the left hand.
  slurs?: [number, number, number][];
  difficulty: number;
  grade: number;
  hardest: [number, number][];
  tempos: [number, number][];
  measures: Measure[];
  cues: { at: number; words?: string; dynamic?: string; hairpin?: string }[];
  steps: Step[];
}
