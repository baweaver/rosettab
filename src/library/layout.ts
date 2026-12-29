import { temposOf } from './tempos';
import { Measure, Step, TabData } from './types';

// Where everything on the page goes, in units of one string gap at 100%.

export interface Placed {
  step: Step;
  x: number;
  length: number;
}

export interface Box {
  measure: Measure;
  x: number;
  width: number;
  steps: Placed[];
  // The plucking letters, unless they are the same as in the measure before.
  letters: boolean;
  words?: string;
  // Room for a clef, a key or a meter before the music. It stays as wide as it is.
  lead?: number;
  // The part of it for a new key, which the start of a line has anyway.
  rekeyed?: number;
  // Where notes and rests are, for written music.
  marks?: Mark[];
}

export interface Mark {
  at: number;
  x: number;
}

export interface Stem {
  x: number;
  flags: number;
  half: boolean;
  whole: boolean;
  dotted: boolean;
  triplet: boolean;
  beat: number;
}

export const PAD = 14;
export const NARROWEST = 46;

export const width = (tab: TabData, length: number, digits: number) =>
  7 + digits * 6.2 + 9 * Math.sqrt(Math.max(length, 3) / (tab.beat / 4));

export const boxes = (tab: TabData): Box[] => {
  let pattern = '';
  let from = 0;
  // One tempo for the whole piece is in the player already.
  const speeds = temposOf(tab);
  const tempos = speeds.length > 1 ? speeds : [];
  return tab.measures.map((measure) => {
    const steps: Step[] = [];
    while (from < tab.steps.length && tab.steps[from].at < measure.stop) {
      if (tab.steps[from].at >= measure.start) steps.push(tab.steps[from]);
      from += 1;
    }
    let x = PAD;
    const placed = steps.map((step, index) => {
      const next = index + 1 < steps.length ? steps[index + 1].at : measure.stop;
      const digits = Math.max(...step.notes.map((note) => (note.label || String(note.fret)).length));
      const here = { step, x: x + digits * 3.1, length: next - step.at };
      x += width(tab, next - step.at, digits);
      return here;
    });
    const now = steps
      .map((step) => `${step.at - measure.start}:${step.notes.map((note) => `${note.string}${note.pluck}`)}`)
      .join(' ');
    const letters = now !== pattern;
    pattern = now;
    const inside = ({ at }: { at: number }) => at >= measure.start && at < measure.stop;
    const said = tab.cues.filter(inside).map((cue) => ({ at: cue.at, text: cue.words || cue.dynamic || '' }));
    const paces = tempos.filter(inside).map(({ at, text }) => ({ at, text: `♩ ${text}` }));
    const words = [...said, ...paces]
      .filter(({ text }) => text)
      .sort((one, other) => one.at - other.at)
      .map(({ text }) => text)
      .join(', ');
    return { measure, x: 0, width: Math.max(x, NARROWEST), steps: placed, letters, words: words || undefined };
  });
};

// Fills each line from edge to edge. The last one stays as it is unless it is nearly full. start is the
// room that a line needs before its first measure.
export const lines = (all: Box[], room: number, start: (box: Box) => number = () => 0): Box[][] => {
  const found: Box[][] = [];
  let line: Box[] = [];
  let used = 0;
  const first = (box: Box): Box => ({ ...box, lead: start(box) + (box.lead || 0) - (box.rekeyed || 0) });
  const whole = (box: Box) => box.width + (box.lead || 0);
  all.forEach((box) => {
    if (line.length > 0 && used + whole(box) > room * 1.08) {
      found.push(line);
      line = [];
      used = 0;
    }
    const here = line.length === 0 ? first(box) : box;
    line.push(here);
    used += whole(here);
  });
  if (line.length > 0) found.push(line);

  return found.map((boxesHere, index) => {
    const total = boxesHere.reduce((sum, box) => sum + box.width, 0);
    const last = index === found.length - 1 && found.length > 1;
    const leads = boxesHere.reduce((sum, box) => sum + (box.lead || 0), 0);
    const stretch = last && total + leads < room * 0.75 ? 1 : (room - leads) / total;
    let x = 0;
    return boxesHere.map((box) => {
      const lead = box.lead || 0;
      const placed = {
        ...box,
        x,
        width: lead + box.width * stretch,
        steps: box.steps.map((step) => ({ ...step, x: lead + step.x * stretch })),
        marks: box.marks?.map((mark) => ({ ...mark, x: lead + mark.x * stretch })),
      };
      x += placed.width;
      return placed;
    });
  });
};

export const stems = (tab: TabData, box: Box): Stem[] => {
  const { beat } = tab;
  const triple = beat / 3;
  return box.steps.map(({ step, x, length }) => {
    const at = step.at - box.measure.start;
    const triplet = [triple, triple / 2, triple / 4, triple * 2].some((one) => Math.abs(length - one) < 0.5);
    const plain = triplet ? length * 1.5 : length;
    const names = [beat * 4, beat * 2, beat, beat / 2, beat / 4, beat / 8];
    const size = names.find((name) => name <= plain + 0.5) || beat / 8;
    return {
      x,
      flags: Math.max(0, Math.round(Math.log2(beat / size))),
      half: size === beat * 2,
      whole: size >= beat * 4,
      dotted: plain >= size * 1.5 - 0.5 && !triplet,
      triplet,
      beat: Math.floor(at / beat),
    };
  });
};
