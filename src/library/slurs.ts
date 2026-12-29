import type { TabData } from './types.ts';

// A note that the left hand plays by itself, out of the one before it on the same string.
export interface Slur {
  from: number;
  to: number;
  string: number;
  // h for a hammer-on and p for a pull-off, if that is known.
  letter: string;
}

const LETTERS: { [kind: string]: string } = { 'hammer-on': 'h', 'pull-off': 'p' };

const known = new WeakMap<TabData, Slur[]>();

const found = (tab: TabData): Slur[] => {
  const last = new Map<number, { at: number }>();
  const slurs = (tab.slurs || []).map(([from, to, string]) => ({ from, to, string, letter: '' }));
  tab.steps.forEach(({ at, notes }) => {
    notes.forEach((note) => {
      const before = last.get(note.string);
      if (note.slur && before) slurs.push({ from: before.at, to: at, string: note.string, letter: LETTERS[note.slur] || '' });
      last.set(note.string, { at });
    });
  });
  return slurs;
};

export const slursOf = (tab: TabData): Slur[] => {
  if (!known.has(tab)) known.set(tab, found(tab));
  return known.get(tab)!;
};
