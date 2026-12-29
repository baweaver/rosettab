import { seeded } from './random';
import { Measure, Note, Shape, Step, TabData } from './types';

// Turns a tab into a performance: how loud and how bright each note is, when exactly it
// sounds and how long it rings. It follows what the composer wrote, and where nothing is
// written it does what players do, such as breathing at the end of a phrase.

export interface Strike {
  string: number;
  fret: number;
  pitch: number;
  // Seconds before or after its place in the music.
  shift: number;
  // The tick where the finger leaves the string.
  until: number;
  // From 0 to 1, where 0.4 is p and 0.8 is f.
  force: number;
  tune: boolean;
}

export interface Played {
  at: number;
  strikes: Strike[];
}

const LEVELS: { [name: string]: number } = { ppp: 0.24, pp: 0.32, p: 0.43, mp: 0.53, mf: 0.63, f: 0.77, ff: 0.89, fff: 0.97 };
const USUAL = 0.56;

const LOUDER = /cresc/i;
const SOFTER = /\b(dim|decresc|morendo|smorz|calando|perdendo)/i;
const SLOWER = /\b(rit|rall|allarg|slentando|zögernd|zurückhaltend)/i;
const FASTER = /\b(accel|string|stretto|affrett)/i;
const BACK = /(a tempo|in tempo|tempo i|tempo primo|im tempo|im zeitma)/i;
const LITTLE = /\b(poco|un poco|etwas)\b/i;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const endOf = (tab: TabData) => tab.measures[tab.measures.length - 1].stop;

export const measureAt = (measures: Measure[], tick: number) => {
  let low = 0;
  let high = measures.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (measures[middle].start <= tick) low = middle;
    else high = middle - 1;
  }
  return low;
};

// How much of each rule a character asks for. The rules are from the KTH system, and the table there
// says how to play happy, tender, angry and sad music: small, medium, large or the other way round.
// The numbers are ours. https://doi.org/10.2478/v10053-008-0052-x
interface Manner {
  // Faster in the middle of a phrase than at its ends, and louder.
  arch: number;
  // Short notes shorter and softer than they are written.
  contrast: number;
  // The gap after the last note of a phrase.
  punctuation: number;
}

const MANNERS: { [character in Shape['character']]: Manner } = {
  bright: { arch: 0.7, contrast: 1.5, punctuation: 1.5 },
  mellow: { arch: 0.7, contrast: 0, punctuation: 0.6 },
  stormy: { arch: 0.5, contrast: 1.5, punctuation: 1 },
  somber: { arch: 1.5, contrast: -0.7, punctuation: 0.6 },
};
const PLAIN: Manner = { arch: 1, contrast: 0, punctuation: 1 };
const mannerOf = (tab: TabData) => (tab.shape ? MANNERS[tab.shape.character] : PLAIN);

// From -1, much shorter than the usual wait for the next note, to 1, much longer.
const lengthAt = (tab: TabData) => {
  const starts = tab.steps.map((step) => step.at);
  const waits = starts.slice(1).map((at, index) => at - starts[index]);
  const usual = [...waits].sort((one, other) => one - other)[Math.floor(waits.length / 2)] || tab.beat;
  return (tick: number) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (starts[middle] <= tick) low = middle;
      else high = middle - 1;
    }
    return waits[low] ? between(Math.log2(waits[low] / usual), -1, 1) : 0;
  };
};

// How likely a phrase is to have this many measures.
const LENGTHS: { [measures: number]: number } = { 2: 0.1, 3: 0.3, 4: 1, 5: 0.3, 6: 0.45, 7: 0.1, 8: 0.7 };

// Where phrases start, in ticks. A phrase tends to end on a long note of the tune.
export const phrasesOf = (tab: TabData) => {
  if (tab.shape && tab.shape.phrases.length > 0) return [0, ...tab.shape.phrases.filter((tick) => tick > 0)];

  const tune = tab.steps.filter((step) => step.notes.some((note) => note.tune)).map((step) => step.at);
  const waits = tune.slice(1).map((at, index) => at - tune[index]);
  const usual = [...waits].sort((one, other) => one - other)[Math.floor(waits.length / 2)] || tab.beat;
  const rest = (tick: number) => {
    const next = tune.findIndex((at) => at >= tick);
    return next > 0 ? between(waits[next - 1] / usual - 1, 0, 4) / 4 : 0;
  };
  const marked = new Set([...tab.cues.map((cue) => cue.at), ...tab.tempos.map(([at]) => at)]);

  const starts = [0];
  let index = 0;
  while (tab.measures.length - index > 5) {
    let best = 4;
    let most = -1;
    Object.keys(LENGTHS).forEach((key) => {
      const long = Number(key);
      if (index + long > tab.measures.length - 2) return;
      const tick = tab.measures[index + long].start;
      const score = LENGTHS[long] + 1.2 * rest(tick) + (marked.has(tick) ? 0.4 : 0);
      if (score > most) [best, most] = [long, score];
    });
    index += best;
    starts.push(tab.measures[index].start);
  }
  return starts;
};

// Loudness as it is written, with a crescendo growing toward the next mark.
export const loudnessOf = (tab: TabData) => {
  const cues = [...tab.cues].sort((one, other) => one.at - other.at);
  const end = endOf(tab);
  const long = tab.measures[0].stop - tab.measures[0].start || tab.beat * 4;
  const knots: [number, number][] = [[0, USUAL]];
  let level = USUAL;
  cues.forEach((cue, index) => {
    if (cue.dynamic && LEVELS[cue.dynamic]) {
      level = LEVELS[cue.dynamic];
      knots.push([cue.at - 0.01, NaN], [cue.at, level]);
    }
    const words = cue.words || '';
    const way = LOUDER.test(words) && !/decresc/i.test(words) ? 1 : SOFTER.test(words) ? -1 : 0;
    if (way === 0) return;
    const next = cues.slice(index + 1).find((one) => one.dynamic && LEVELS[one.dynamic] && one.at > cue.at);
    const near = next && next.at - cue.at <= long * 8 ? next : undefined;
    const target = near ? LEVELS[near.dynamic!] : level;
    // A crescendo that leads to a sudden p still grows first.
    const goal = (target - level) * way > 0.02 ? target : between(level + way * (LITTLE.test(words) ? 0.09 : 0.16), 0.2, 1);
    knots.push([cue.at, level], [near ? near.at - 0.02 : Math.min(end, cue.at + long * 3), goal]);
    level = goal;
  });
  knots.sort((one, other) => one[0] - other[0]);
  // A mark holds until the next one, unless something leads there.
  const filled: [number, number][] = [];
  knots.forEach(([at, value]) => {
    const last = filled[filled.length - 1];
    filled.push([at, Number.isNaN(value) ? (last ? last[1] : USUAL) : value]);
  });
  return (tick: number) => valueAt(filled, tick);
};

const valueAt = (knots: [number, number][], tick: number) => {
  if (tick <= knots[0][0]) return knots[0][1];
  let low = 0;
  let high = knots.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (knots[middle][0] <= tick) low = middle;
    else high = middle - 1;
  }
  const next = knots[low + 1];
  const [at, value] = knots[low];
  if (!next || next[0] === at) return value;
  return value + ((next[1] - value) * (tick - at)) / (next[0] - at);
};

// How far along a phrase a tick is, from 0 to 1.
const placeIn = (starts: number[], end: number, tick: number) => {
  let index = starts.length - 1;
  while (index > 0 && starts[index] > tick) index -= 1;
  const stop = starts[index + 1] || end;
  return { index, share: between((tick - starts[index]) / Math.max(1, stop - starts[index]), 0, 1) };
};

// The tempo that a piece ends at, and what one doubling of a note's length does to its tempo and force.
const SLOWEST = 0.7;
const CONTRAST = 0.03;
const SOFTER_SHORT = 0.06;

// The left hand alone is softer than a plucking finger.
const SLURRED = 0.75;

// Seconds between two phrases.
const GAP = 0.05;

// As a share of the tempo: slower into a phrase and out of it, and as the words ask.
const paceOf = (tab: TabData, starts: number[]) => {
  const end = endOf(tab);
  // A tempo that changes in every other measure was played by a person or written out.
  const free = tab.tempos.length / tab.measures.length >= 0.5;
  const beats = (end - tab.measures[Math.max(0, tab.measures.length - 2)].start) / tab.beat;
  const spans: { from: number; to: number; goal: number }[] = [];
  const written = (from: number, to: number) => tab.tempos.some(([at]) => at > from && at < to);

  tab.cues.forEach((cue) => {
    const words = cue.words || '';
    const slower = SLOWER.test(words);
    if (!slower && !FASTER.test(words)) return;
    const measure = measureAt(tab.measures, cue.at);
    const furthest = tab.measures[Math.min(tab.measures.length - 1, measure + 2)].stop;
    const back = tab.cues.find((one) => one.at > cue.at && BACK.test(one.words || ''));
    const change = tab.tempos.find(([at]) => at > cue.at);
    const to = Math.min(furthest, back ? back.at : Infinity, change ? change[0] : Infinity, end);
    const little = LITTLE.test(words);
    // Where the tempos of the tab change by themselves, the words only say so.
    if (written(cue.at - 1, furthest)) return;
    if (to > cue.at) spans.push({ from: cue.at, to, goal: slower ? (little ? 0.86 : 0.76) : little ? 1.07 : 1.14 });
  });
  const close = end - Math.min(beats, 6) * tab.beat;
  const slowed = spans.some((span) => span.goal < 1 && span.to > close);
  const manner = mannerOf(tab);
  const lengths = lengthAt(tab);
  const closing = !free && !slowed && !written(close, end);

  return (tick: number) => {
    let pace = 1;
    spans.forEach(({ from, to, goal }) => {
      if (tick >= from && tick < to) pace *= 1 + (goal - 1) * ((tick - from) / (to - from)) ** 1.3;
    });
    // The end slows down as a runner does who stops: with the square root of what is left.
    if (closing && tick >= close) {
      const left = (end - tick) / Math.max(1, end - close);
      pace *= Math.sqrt(SLOWEST ** 2 + (1 - SLOWEST ** 2) * left);
    }
    if (free) return pace;
    pace *= 1 - CONTRAST * manner.contrast * lengths(tick);
    const { share } = placeIn(starts, end, tick);
    const breath = share > 0.86 ? -0.085 * ((share - 0.86) / 0.14) : 0;
    return pace * (1 + manner.arch * (0.045 * Math.sin(Math.PI * Math.min(1, share / 0.86)) - 0.015 + breath));
  };
};

// When each tick sounds.
export class Timing {
  private ticks: number[] = [0];
  private seconds: number[] = [0];

  constructor(tab: TabData, pace: (tick: number) => number = () => 1) {
    const end = endOf(tab);
    const grid = new Set<number>(tab.tempos.map(([at]) => at).filter((at) => at > 0 && at < end));
    for (let tick = tab.beat / 4; tick < end; tick += tab.beat / 4) grid.add(tick);
    grid.add(end);
    let index = 0;
    [...Array.from(grid)].sort((one, other) => one - other).forEach((tick) => {
      const from = this.ticks[this.ticks.length - 1];
      while (index + 1 < tab.tempos.length && tab.tempos[index + 1][0] <= from) index += 1;
      const speed = (tab.tempos[index][1] / 60) * pace((from + tick) / 2);
      this.ticks.push(tick);
      this.seconds.push(this.seconds[this.seconds.length - 1] + (tick - from) / tab.beat / speed);
    });
  }

  secondsAt(tick: number) {
    return this.cross(this.ticks, this.seconds, tick);
  }

  tickAt(seconds: number) {
    return this.cross(this.seconds, this.ticks, seconds);
  }

  // Finds where a value is in one list, and what goes with it in the other.
  private cross(from: number[], to: number[], value: number) {
    let low = 0;
    let high = from.length - 2;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (from[middle] <= value) low = middle;
      else high = middle - 1;
    }
    const wide = from[low + 1] - from[low];
    return wide > 0 ? to[low] + ((to[low + 1] - to[low]) * (value - from[low])) / wide : to[low];
  }
}

// How long a note rings. A finger can stay down until it is needed, and an open string
// rings on by itself, but not into a note that rubs against it.
const ringsUntil = (tab: TabData, index: number, note: Note, measureStop: number) => {
  const furthest = note.tune ? note.stop : Math.max(note.stop, Math.min(measureStop, note.stop + 2 * tab.beat));
  for (let next = index + 1; next < tab.steps.length; next += 1) {
    const step: Step = tab.steps[next];
    if (step.at >= furthest && step.at >= note.stop) break;
    if (step.notes.some((other) => other.string === note.string)) return step.at;
    if (step.at < note.stop) continue;
    const lifted = note.fret > 0 && step.notes.some((other) => other.fret > 0 && (other.finger === note.finger || Math.abs(other.fret - note.fret) > 3));
    const rubs = step.notes.some((other) => [1, 2, 10, 11].includes(Math.abs(other.pitch - note.pitch) % 12));
    const lowest = Math.min(...step.notes.map((other) => other.pitch));
    if (lifted || rubs || (note.pitch < 52 && lowest < 52 && lowest !== note.pitch)) return step.at;
  }
  return furthest;
};

const accentAt = (measure: Measure, beat: number, tick: number) => {
  const into = tick - measure.start;
  if (into < 1) return 1.07;
  const half = (measure.stop - measure.start) / 2;
  if (measure.meter[0] % 2 === 0 && Math.abs(into - half) < 1) return 1.02;
  return into % beat < 1 ? 0.98 : 0.92;
};

// Notes that the accompaniment strikes over and over. Mertz finds them the same way, in Drones.
const DRONE = { fewest: 3, beats: 2, quieter: 0.6 };

export const dronesOf = (tab: TabData) => {
  const starts = new Map<number, number[]>();
  tab.steps.forEach((step) => step.notes.filter((note) => !note.tune).forEach((note) => starts.set(note.pitch, [...(starts.get(note.pitch) || []), step.at])));
  const found = new Set<string>();
  starts.forEach((ticks, pitch) => {
    let run: number[] = [];
    [...ticks, Infinity].forEach((tick) => {
      if (run.length > 0 && tick - run[run.length - 1] > DRONE.beats * tab.beat) {
        // The ear still follows the first one.
        if (run.length >= DRONE.fewest) run.slice(1).forEach((at) => found.add(`${at}:${pitch}`));
        run = [];
      }
      run.push(tick);
    });
  });
  return found;
};

// With free time off, every beat has the same length, which is easier to practice with.
export const perform = (tab: TabData, freely = true): { timing: Timing; steps: Played[] } => {
  const starts = phrasesOf(tab);
  const end = endOf(tab);
  const loudness = loudnessOf(tab);
  const random = seeded(tab.steps.length + tab.key + 11);
  const drones = dronesOf(tab);
  const tuneOf = (step: Step) => step.notes.find((note) => note.tune);

  const manner = mannerOf(tab);
  const lengths = lengthAt(tab);
  const speed = (tab.tempos[0][1] / 60) * tab.beat;
  const gap = GAP * manner.punctuation * speed;

  const middles = starts.map((start, index) => {
    const stop = starts[index + 1] || end;
    const pitches = tab.steps.filter((step) => step.at >= start && step.at < stop).map(tuneOf).filter(Boolean).map((note) => note!.pitch);
    return pitches.reduce((sum, pitch) => sum + pitch, 0) / (pitches.length || 1);
  });

  const steps = tab.steps.map((step, index) => {
    const measure = tab.measures[measureAt(tab.measures, step.at)];
    const { index: phrase, share } = placeIn(starts, end, step.at);
    // A phrase grows to a point a little past its middle, and then lets go.
    const arch = share < 0.62 ? Math.sin((Math.PI / 2) * (share / 0.62)) : Math.cos((Math.PI / 2) * ((share - 0.62) / 0.38));
    const shape = (0.9 + 0.17 * arch * manner.arch) * accentAt(measure, tab.beat, step.at) * (1 + SOFTER_SHORT * manner.contrast * lengths(step.at));
    const lead = tuneOf(step);
    const lean = lead ? between((lead.pitch - middles[phrase]) * 0.012, -0.08, 0.11) : 0;
    const lowest = Math.min(...step.notes.map((note) => note.pitch));

    // The thumb goes first, and the tune lands on the beat.
    const order = [...step.notes].sort((one, other) => one.string - other.string);
    const wide = order.length > 4 ? 0.021 : order.length > 2 ? 0.011 : 0.007;
    const late = freely ? (random() - 0.5) * 0.009 : 0;

    // The tune lifts before the next phrase.
    const breathing = (until: number, note: Note, at: number) => {
      const next = starts[phrase + 1];
      return note.tune && next && until >= next ? Math.max(at + 1, next - gap) : until;
    };

    const strikes = order.map((note, place) => {
      const usual = note.tune ? 1 : note.pitch === lowest && note.pitch < 57 ? 0.86 : 0.7;
      const part = drones.has(`${step.at}:${note.pitch}`) ? usual * DRONE.quieter : usual;
      const force = loudness(step.at) * shape * part * (1 + (note.tune ? lean : 0)) * (note.slur ? SLURRED : 1) * (1 + (random() - 0.5) * 0.08);
      return {
        string: note.string,
        fret: note.fret,
        pitch: note.pitch,
        shift: late - (order.length - 1 - place) * wide,
        until: breathing(ringsUntil(tab, index, note, measure.stop), note, step.at),
        force: between(force, 0.12, 1),
        tune: Boolean(note.tune),
      };
    });
    return { at: step.at, strikes };
  });
  return { timing: new Timing(tab, freely ? paceOf(tab, starts) : undefined), steps };
};
