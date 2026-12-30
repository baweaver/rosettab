import type { TabData } from './types.ts';

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

// How a guitar is tuned for a piece, from the lowest string to the highest, such as E2 A2 D3 G3 B3 E4.
export interface Tuning {
  name: string;
  strings: string[];
  capo?: number;
}

const KNOWN: Record<string, string> = {
  'E2 A2 D3 G3 B3 E4': 'Standard',
  'D2 A2 D3 G3 B3 E4': 'Drop D',
  'D2 G2 D3 G3 B3 D4': 'Open G',
};

export const noteName = (pitch: number) => NAMES[pitch % 12];

export const tuningOf = (tab: Pick<TabData, 'tuning' | 'capo'>): Tuning => {
  const strings = tab.tuning.map((pitch) => `${noteName(pitch)}${Math.floor(pitch / 12) - 1}`);
  return { name: KNOWN[strings.join(' ')] || 'Retuned', strings, ...(tab.capo > 0 && { capo: tab.capo }) };
};

export const sameTuning = (one: Tuning, other: Tuning) =>
  one.strings.join(' ') === other.strings.join(' ') && (one.capo || 0) === (other.capo || 0);
