import { Note, TabData } from './types';

// What a page says about the left hand: the fingers that a player couldn't guess, and barres.

export interface Barre {
  from: number;
  // Where the last note under it starts.
  to: number;
  fret: number;
  half: boolean;
}

const placeOf = (note: Note) => `${note.string} ${note.fret} ${note.finger}`;

// The fret where the first finger would be, with one finger on each fret.
const positionOf = (note: Note) => note.fret - note.finger! + 1;

// A finger can reach this much further without the hand moving.
const STRETCH = 1;

// Each finger where the hand moves, where one isn't over its own fret and in a new chord. The others follow
// from those before, until the hand moves again.
export const worthShowing = (tab: TabData): Set<Note> => {
  const shown = new Set<Note>();
  let position = NaN;
  let known = new Set<string>();
  tab.steps.forEach((step) => {
    const fretted = step.notes.filter((note) => note.finger && note.fret > 0);
    if (fretted.length === 0) return;
    const again = fretted.every((note) => known.has(placeOf(note)));
    const moved = !again && !fretted.some((note) => Math.abs(positionOf(note) - position) <= STRETCH);
    if (moved) {
      position = Math.min(...fretted.map(positionOf));
      known = new Set();
    }
    fretted.forEach((note) => {
      const plain = fretted.length === 1 && !moved && positionOf(note) === position;
      if (!known.has(placeOf(note)) && !plain) shown.add(note);
      known.add(placeOf(note));
    });
  });
  return shown;
};

// A barre over fewer strings than this is half of one.
const WHOLE = 5;

// Where the first finger holds more than one string at a fret.
export const barresOf = (tab: TabData): Barre[] => {
  const found: Barre[] = [];
  let held: { notes: Note[]; from: number; to: number } | null = null;
  const finish = () => {
    if (!held) return;
    const strings = held.notes.map((note) => note.string);
    if (new Set(strings).size > 1) {
      // It reaches from the first string to the lowest one that it is needed on.
      const half = tab.tuning.length - Math.min(...strings) < WHOLE;
      found.push({ from: held.from, to: held.to, fret: held.notes[0].fret, half });
    }
    held = null;
  };
  tab.steps.forEach((step) => {
    const first = step.notes.filter((note) => note.finger === 1 && note.fret > 0);
    if (first.length === 0) return;
    // A finger that only comes to another string at the end of a note jumps. A chord that is struck again stays.
    const chord = first.length > 1 && held && held.notes.length > 1;
    const goes = held && held.notes[0].fret === first[0].fret && held.notes.some((note) => note.stop > step.at || (chord && note.stop === step.at));
    if (!goes) finish();
    held = held ? { ...held, notes: [...held.notes, ...first], to: step.at } : { notes: first, from: step.at, to: step.at };
  });
  finish();
  return found;
};
