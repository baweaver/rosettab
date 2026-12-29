import { Measure, Note, Step, TabData } from './types';

// Turns a tab into written music: keys, two or three voices, note values with ties, beams and
// accidentals. The voices are split as mertz does for MusicXML (lib/mertz/tabs/engraver.rb).
// Where things go on the page is up to engraving.ts.

export interface Spelled {
  // Lines and spaces, counted up from C0. Written an octave above the sound, as guitar music is.
  line: number;
  alter: number;
}

export interface Head extends Spelled {
  note: Note;
  // Written before the note, if the key and the measure so far don't already say it.
  accidental?: number;
}

export interface Value {
  // 0 is a whole note, 1 a half note, 2 a quarter note and so on.
  base: number;
  dotted: boolean;
  triplet: boolean;
}

// line is a measure's only voice. The tune is in the upper one.
export type Voice = 'upper' | 'middle' | 'bass' | 'line';

// Which way the stems go. Alone, that depends on where the notes are.
export type Part = 'up' | 'down' | 'alone';

// A note, a chord or a rest.
export interface Sign {
  at: number;
  length: number;
  value: Value;
  voice: Voice;
  part: Part;
  heads: Head[];
  // Held on into the next sign.
  tie?: Sign;
  tied: boolean;
  // Signs with the same number are under one beam, or in one triplet.
  beam?: number;
  triplet?: number;
  // A rest for the whole measure, whatever its length.
  full?: boolean;
  // Written small before the next note, and not counted.
  grace?: boolean;
}

export interface Bar {
  signs: Sign[];
  key: number;
  // Only where it changes.
  meter?: [number, number];
  // The accompaniment sounds longer than it is written.
  rings: boolean;
}

// As in mertz: which notes belong to the bass.
const BASS_BELOW = 55;
const BASS_CHORD_BELOW = 60;
const BASS_UNDER_TUNE_BELOW = 53;
// A note this far over a bass that still sounds is part of the chord on it, not the next bass. If basses
// are written as long as they last, any note over it is.
const OVER_BASS = 7;

const OCTAVE = 12;
const LETTERS = 7;
// A string that is released this much late doesn't mean anything.
const LOOSE = 3;

const modulo = (number: number, by: number) => ((number % by) + by) % by;

// --- key and spelling ---------------------------------------------------------------

const MOST_ACCIDENTALS = 6;
// Another key has to save this many accidentals before the signature changes.
const CHANGE = 30;

const inKey = (pitch: number, key: number) => modulo(pitch * 7 - key + 1, OCTAVE) < LETTERS;

// 0, C major, A minor or that nobody knows, 1, -1, 2 and so on: the first is taken if two are as good.
const KEYS: number[] = [0];
for (let size = 1; size <= MOST_ACCIDENTALS; size += 1) KEYS.push(size, -size);

// The signature of each measure. Where the data has none, those with the fewest accidentals.
export const keysOf = (tab: TabData, steps: Step[][] = stepsIn(tab)): number[] => {
  const { keys } = tab;
  if (keys && keys.length > 0) {
    return tab.measures.map((measure) => keys.reduce((key, [at, one]) => (at <= measure.start ? one : key), keys[0][1]));
  }
  if (tab.key !== 0) return tab.measures.map(() => tab.key);

  let costs: number[] = KEYS.map((key) => (key === 0 ? 0 : 1));
  const trail = steps.map((here) => {
    const pitches = here.flatMap((step) => step.notes.map((note) => note.pitch));
    const cheapest = costs.indexOf(Math.min(...costs));
    const from = costs.map((cost, index) => (cost <= costs[cheapest] + CHANGE ? index : cheapest));
    costs = KEYS.map(
      (key, index) =>
        Math.min(costs[index], costs[cheapest] + CHANGE) + pitches.filter((pitch) => !inKey(pitch, key)).length
    );
    return from;
  });
  let index = costs.indexOf(Math.min(...costs));
  const found: number[] = [];
  for (let measure = trail.length - 1; measure >= 0; measure -= 1) {
    found[measure] = KEYS[index];
    index = trail[measure][index];
  }
  return found;
};

// The letters C D E F G A B for the places F C G D A E B on the line of fifths.
const LETTER_OF_FIFTH = [3, 0, 4, 1, 5, 2, 6];
const alterOf = (fifth: number) => Math.floor((fifth + 1) / LETTERS);

// Spells a pitch as close to the key as it gets: in C major and A minor, E♭ B♭ F♯ C♯ and G♯.
// rises says that the note leads up by a semitone, which makes D♯ of E♭.
export const spell = (pitch: number, key: number, rises = false): Spelled => {
  let fifth = key - 3 + modulo(pitch * 7 - key + 3, OCTAVE);
  if (fifth === key - 3 && rises) fifth += OCTAVE;
  if (alterOf(fifth) > 1 && !(rises && alterOf(fifth) === 2)) fifth -= OCTAVE;
  if (alterOf(fifth) < -1) fifth += OCTAVE;
  const alter = alterOf(fifth);
  const letter = LETTER_OF_FIFTH[modulo(fifth + 1, LETTERS)];
  return { line: Math.floor((pitch - alter) / OCTAVE) * LETTERS + letter, alter };
};

// What a signature says about each letter.
const signature = (key: number): number[] => {
  const alters = Array(LETTERS).fill(0);
  for (let index = 0; index < Math.abs(key); index += 1) {
    alters[LETTER_OF_FIFTH[key > 0 ? index : LETTERS - 1 - index]] = Math.sign(key);
  }
  return alters;
};

// How many steps ahead to look for where a note goes.
const FOLLOWED = 4;

// One spelling for each pitch class in a measure: the one that suits most of its notes.
const speller = (steps: Step[], following: Step[], key: number) => {
  const votes = Array(OCTAVE).fill(0);
  const all = [...steps, ...following.slice(0, 1)];
  steps.forEach((step, index) => {
    const later = all.slice(index + 1, index + 1 + FOLLOWED).flatMap((one) => one.notes.map((note) => note.pitch));
    step.notes.forEach(({ pitch }) => {
      const near = later.find((other) => other !== pitch && Math.abs(other - pitch) <= 2);
      votes[pitch % OCTAVE] += near === pitch + 1 ? 1 : -1;
    });
  });
  return (pitch: number) => spell(pitch, key, votes[pitch % OCTAVE] > 0);
};

// --- meter --------------------------------------------------------------------------

export interface Pulse {
  // Where beats are counted from. Before the measure, if it is a pickup.
  origin: number;
  // Ticks of a beat, which has three parts in 6/8.
  unit: number;
  compound: boolean;
}

export const pulseOf = (measure: Measure, beat: number, first = false): Pulse => {
  const [beats, type] = measure.meter;
  const compound = type >= 8 && type <= 16 && beats % 3 === 0;
  const nominal = (beats * beat * 4) / type;
  const pickup = first && measure.stop - measure.start < nominal;
  return { origin: pickup ? measure.stop - nominal : measure.start, unit: compound ? (beat * 12) / type : beat, compound };
};

const MOST_BEATS = 18;

// Recordings have measures of 643/640, which nobody wants to read.
const legible = ([beats, type]: [number, number]) => beats <= MOST_BEATS && [1, 2, 4, 8, 16, 32].includes(type);

// --- note values --------------------------------------------------------------------

export interface Stretch {
  start: number;
  stop: number;
}

export interface Piece {
  at: number;
  length: number;
  value: Value;
}

const SHORTEST = 6;

// Every value that a note can have, from the longest to the shortest.
const valuesOf = (whole: number, triplet: boolean): [number, Value][] => {
  const found: [number, Value][] = [];
  for (let base = triplet ? 1 : 0; base <= SHORTEST; base += 1) {
    const length = (whole / 2 ** base) * (triplet ? 2 / 3 : 1);
    if (base > 0) found.push([length * 1.5, { base, dotted: true, triplet }]);
    found.push([length, { base, dotted: false, triplet }]);
  }
  return found;
};

// What is divided in three in a voice: a beat, half of one, or two beats with three quarter notes.
export const triplets = (onsets: number[], measure: Measure, pulse: Pulse, beat: number): Stretch[] => {
  const found: Stretch[] = [];
  const third = beat / 3;
  const inside = (start: number, length: number) =>
    onsets.filter((at) => at > start && at < start + length).map((at) => at - start);
  const odd = (ats: number[]) => ats.some((at) => modulo(at, beat / 8) !== 0);
  const size = pulse.compound ? beat / 2 : beat;
  // Whether the halves of a beat are apart: only one of them is in three, or each has all its notes.
  const halved = (ats: number[]) => {
    const [first, second] = [ats.filter((at) => at < beat / 2), ats.filter((at) => at > beat / 2)];
    return ats.includes(beat / 2) && (!odd(first) || !odd(second) || (first.length > 1 && second.length > 1));
  };
  let start = pulse.origin;
  while (start < measure.stop) {
    const two = inside(start, 2 * beat);
    const wide =
      !pulse.compound &&
      modulo(start - pulse.origin, 2 * beat) === 0 &&
      start + 2 * beat <= measure.stop &&
      two.includes(4 * third) &&
      two.every((at) => at === 2 * third || at === 4 * third);
    const here = inside(start, size);
    if (wide) {
      found.push({ start, stop: start + 2 * beat });
    } else if (odd(here) && size === beat && halved(here)) {
      [start, start + beat / 2].forEach((half) => {
        if (odd(inside(half, beat / 2))) found.push({ start: half, stop: half + beat / 2 });
      });
    } else if (odd(here)) {
      found.push({ start, stop: start + size });
    }
    start += wide ? 2 * beat : size;
  }
  return found;
};

// Cuts a stretch into values that show where the beats are.
export const split = (from: number, to: number, pulse: Pulse, beat: number, threes: Stretch[] = [], rest = false): Piece[] => {
  const plain = valuesOf(beat * 4, false);
  const pieces: Piece[] = [];
  let at = from;
  while (at < to) {
    const now = at;
    const three = threes.find((one) => now >= one.start && now < one.stop);
    const next = threes.find((one) => one.start > now);
    const end = Math.min(to, three ? three.stop : Infinity, next ? next.start : Infinity);
    const inThree = !!three && !(now === three.start && end === three.stop);
    const values = inThree ? valuesOf(beat * 4, true) : plain;
    const length = inThree ? end - now : plainLength(now, end - now, pulse, beat, rest);
    const [found, value] = values.find(([one]) => one <= length) || [length, values[values.length - 1][1]];
    pieces.push({ at: now, length: found, value });
    at += found;
  }
  return pieces;
};

// How much of what is left the next value may take, where nothing is divided in three.
const plainLength = (at: number, room: number, pulse: Pulse, beat: number, rest: boolean): number => {
  const isValue = (length: number) => valuesOf(beat * 4, false).some(([one]) => one === length);
  const { unit, compound } = pulse;
  const into = modulo(at - pulse.origin, unit);
  if (into === 0) {
    if (room < unit) return room;
    // A dotted quarter note on the beat.
    if (!compound && !rest && room === unit * 1.5) return room;
    let length = Math.floor(room / unit) * unit;
    const halfway = modulo(at - pulse.origin, 2 * unit) !== 0;
    // Rests aren't dotted in a simple meter, and don't hide the middle of a measure.
    const hides = () => rest && !compound && (length === 3 * unit || (length > unit && halfway));
    while (!isValue(length) || hides()) length -= unit;
    return length;
  }
  // Half a beat late, a quarter note is easier to read than two eighth notes that are tied.
  if (!compound && !rest && into === unit / 2 && room === unit) return room;
  const length = Math.min(room, unit - into);
  if (isValue(length)) return length;
  const grid = [beat / 2, beat / 4, beat / 8, beat / 16].find((one) => modulo(into, one) === 0);
  return Math.min(length, grid || length);
};

// --- voices -------------------------------------------------------------------------

interface Chord {
  at: number;
  stop: number;
  notes: Note[];
  // The sign in the measure before that it is tied to.
  from?: Sign;
  // Its length is already as it should be written.
  settled?: boolean;
}

interface Place {
  measure: Measure;
  pulse: Pulse;
  beat: number;
  // Whether to write how long a tune and a bass last, over the barline too.
  held: boolean;
}

// A sign that goes on in the next measure, and the voice that it goes on in.
interface Carried {
  sign: Sign;
  voice: Voice;
}

type Voices = { [voice in Voice]?: Chord[] };

const chordOf = (at: number, notes: Note[]): Chord => ({ at, stop: Math.max(...notes.map((note) => note.stop)), notes });

const byPitch = (one: Note, other: Note) => one.pitch - other.pitch;

// A tremolo repeats one note fast, while the thumb plays everything else.
const tremolo = (steps: Step[], beat: number): Set<Note> => {
  const repeated = new Set<Note>();
  steps.forEach((step, index) => {
    const next = steps[index + 1];
    if (!next || next.at - step.at > beat / 4 || step.notes.length > 1 || next.notes.length > 1) return;
    if (step.notes[0].pitch !== next.notes[0].pitch) return;
    repeated.add(step.notes[0]).add(next.notes[0]);
  });
  const thumb = steps.filter((step) => !step.notes.some((note) => repeated.has(note))).length;
  return repeated.size > steps.length / 2 && thumb > 1 ? repeated : new Set();
};

// Splits each step into the tune, the bass and what lies between, or into the upper part and the bass.
const voicesOf = (steps: Step[], sung: boolean, carried: Carried[], { measure, beat, held }: Place): Voices => {
  const upper: Chord[] = [];
  const middle: Chord[] = [];
  const bass: Chord[] = [];
  let lowest: Note | undefined = carried.filter((one) => one.voice === 'bass').map((one) => one.sign.heads[0].note)[0];
  const repeated = tremolo(steps, beat);
  let inner: number[] = [];
  steps.forEach(({ at, notes }, index) => {
    if (!sung && repeated.size > 0) {
      const high = notes.filter((note) => repeated.has(note));
      const low = notes.filter((note) => !repeated.has(note));
      const stop = steps[index + 1]?.at || measure.stop;
      if (high.length > 0) upper.push({ at, stop, notes: high, settled: true });
      if (low.length > 0) bass.push(chordOf(at, low));
      return;
    }
    const tune = sung ? notes.filter((note) => note.tune) : [];
    const [low, ...rest] = notes.filter((note) => !tune.includes(note)).sort(byPitch);
    if (tune.length > 0) upper.push(chordOf(at, tune));
    if (!low) return;
    const deep = sung
      ? low.pitch < BASS_UNDER_TUNE_BELOW
      : low.pitch < BASS_BELOW || (rest.length > 0 && low.pitch < BASS_CHORD_BELOW);
    const onBass = lowest && lowest.stop >= at + beat / 2 && low.pitch >= lowest.pitch + (held ? 1 : OVER_BASS);
    // The same note again stays in its voice.
    const again = sung && rest.length === 0 && inner.includes(low.pitch);
    const under = deep && !onBass && !again;
    if (under) {
      bass.push(chordOf(at, [low]));
      lowest = low;
    }
    const others = under ? rest : [low, ...rest];
    inner = others.map((note) => note.pitch);
    if (others.length > 0) (sung ? middle : upper).push(chordOf(at, others));
  });
  return { upper, middle, bass };
};

// How long the chords of a voice are written: to the next one, however long the strings ring or
// however early a hand has to leave. Only a silence that starts on a beat becomes a rest. What is held
// is written as long as it lasts.
const written = (chords: Chord[], { measure, pulse, beat, held }: Place, exact = false): Chord[] =>
  chords.map((chord, index) => {
    if (chord.settled) return chord;
    const next = index + 1 < chords.length ? chords[index + 1].at : measure.stop;
    const grid = exact && held ? beat / 2 : pulse.unit;
    const over = pulse.origin + Math.ceil((chord.stop - LOOSE - pulse.origin) / grid) * grid;
    return { ...chord, stop: over > chord.at && next - over >= beat / 2 ? over : next };
  });

const together = (one: Chord[], other: Chord[]): Chord[] => {
  const all = new Map<number, Chord>();
  [...one, ...other].forEach((chord) => {
    const here = all.get(chord.at);
    all.set(chord.at, here ? { ...here, stop: Math.max(here.stop, chord.stop), notes: [...here.notes, ...chord.notes] } : chord);
  });
  return Array.from(all.values()).sort((a, b) => a.at - b.at);
};

const averageOf = (chords: Chord[]) => {
  const pitches = chords.flatMap((chord) => chord.notes.map((note) => note.pitch));
  return pitches.reduce((sum, pitch) => sum + pitch, 0) / pitches.length;
};

const singsUnder = (tune: Chord[], inner: Chord[]) => tune.length > 0 && inner.length > 0 && averageOf(inner) > averageOf(tune);

// What is under the tune is one voice, unless the bass is held under the rest.
const lower = (middle: Chord[], bass: Chord[], place: Place): Voices => {
  const long = written(bass, place, true);
  const short = written(middle, place);
  const under = long.some((low) => low.from || short.some((chord) => chord.stop > low.at && chord.at < low.stop && chord.stop !== low.stop));
  if (middle.length === 0) return { bass: long };
  if (!under && !place.held) return { middle: written(together(middle, bass), place) };

  // Those that start and end together are one chord. If a page doesn't have to say how long basses last,
  // one of a beat or less is part of the voice over it, unless that moves on while the bass is held.
  const joins = (low: Chord) => {
    const goesOn = place.held && low.notes[0].stop >= place.measure.stop + place.beat / 2;
    if (low.from || goesOn) return false;
    const twin = short.find((other) => !other.from && other.at === low.at);
    if (twin && twin.stop === low.stop) return true;
    const brief = !place.held && low.stop - low.at <= place.pulse.unit;
    return brief && (!!twin || !short.some((other) => other.at > low.at && other.at < low.stop));
  };
  const own = long.filter((low) => !joins(low));
  return { middle: written(together(middle, bass.filter((_, index) => joins(long[index]))), place), bass: own };
};

// Whether a line runs through both voices one note at a time, as scales do.
const oneLine = (upper: Chord[], bass: Chord[]) => {
  if (upper.length === 0 || bass.length === 0) return true;
  if (bass.some((low) => low.from || upper.some((chord) => chord.at === low.at)) || bass.length > upper.length) return false;
  return bass.some((low, index) => {
    const next = bass[index + 1];
    return !!next && !upper.some((chord) => chord.at > low.at && chord.at < next.at);
  });
};

// Whether the notes of the tune are only the first ones of a running line, so that it would have rests
// for most of the measure.
const startsLine = (tune: Chord[], inner: Chord[], place: Place) => {
  if (inner.length === 0 || tune.some((chord) => chord.from || inner.some((other) => other.at === chord.at))) return false;
  const sounding = written(tune, place, true).reduce((sum, chord) => sum + chord.stop - chord.at, 0);
  return sounding <= (place.measure.stop - place.measure.start) / 2;
};

const writtenVoices = (steps: Step[], carried: Carried[], place: Place): Voices => {
  const isTune = (note: Note) => !!note.tune;
  const sung =
    steps.some((step) => step.notes.some(isTune)) || carried.some((one) => one.voice === 'upper' && one.sign.heads.some((head) => isTune(head.note)));
  const { upper = [], middle = [], bass = [] } = voicesOf(steps, sung, carried, place);
  const add = (voice: Voice, chords: Chord[]) => {
    const { start } = place.measure;
    const sign = carried.find((one) => one.voice === voice)?.sign;
    if (!sign || (chords.length > 0 && chords[0].at === start)) return chords;
    const notes = sign.heads.map((head) => head.note).filter((note) => note.stop >= start + place.beat / 2);
    return notes.length > 0 ? [{ ...chordOf(start, notes), from: sign }, ...chords] : chords;
  };
  const high = add('upper', upper);
  const low = add('bass', bass);
  if (sung) {
    const inner = add('middle', middle);
    if (!startsLine(high, inner, place)) {
      const over = singsUnder(high, inner);
      return { upper: written(high, place, true), ...(over ? { middle: written(inner, place), bass: written(low, place, true) } : lower(inner, low, place)) };
    }
    const all = together(high, inner);
    const joins = low.every((chord) => !chord.from && chord.at > all[0].at && !all.some((other) => other.at === chord.at));
    if (joins) return { line: written(together(all, low), place) };
    return { upper: written(all, place), bass: written(low, place, true) };
  }
  if (oneLine(high, low)) return { line: written(together(high, low), place, low.length === 0 || high.length === 0) };
  return { upper: written(high, place), bass: written(low, place, true) };
};

// The upper voice has its stems up, unless it sings under its accompaniment.
const partsOf = ({ upper = [], middle = [] }: Voices): { [voice in Voice]: Part } => {
  const under = singsUnder(upper, middle);
  return { upper: under ? 'down' : 'up', middle: under ? 'up' : 'down', bass: 'down', line: 'alone' };
};

// --- signs --------------------------------------------------------------------------

// Where none of the chords is.
const gaps = (chords: Chord[], measure: Measure): Stretch[] => {
  const found: Stretch[] = [];
  let start = measure.start;
  [...chords]
    .sort((one, other) => one.at - other.at)
    .forEach((chord) => {
      if (chord.at > start) found.push({ start, stop: chord.at });
      start = Math.max(start, chord.stop);
    });
  if (start < measure.stop) found.push({ start, stop: measure.stop });
  return found;
};

const byLine = (one: Head, other: Head) => one.line - other.line || one.alter - other.alter;

// Moments on a grid that no simple rhythm has, such as 5/12 of a beat, as the nearest ones that can be read. A
// note that is struck right before another falls together with it.
const readable = (onsets: number[], { measure, pulse, beat }: Place): ((at: number) => number) => {
  const moved = new Map<number, number>();
  const [fine, coarse] = [beat / 12, beat / 4];
  for (let start = pulse.origin; start < measure.stop; start += beat) {
    const from = start;
    const inside = onsets.filter((at) => at > from && at < from + beat);
    const near = inside.map((at) => from + Math.round((at - from) / coarse) * coarse);
    const odd = inside.length <= 3 && inside.some((at) => modulo(at - from, 2 * fine) === fine);
    const fits = near.every((at, index) => (index > 0 ? at > near[index - 1] : at >= from) && at < from + beat);
    if (odd && fits) inside.forEach((at, index) => moved.set(at, near[index]));
  }
  return (at) => moved.get(at) ?? at;
};

const GRACE: Value = { base: 3, dotted: false, triplet: false };

const signsOf = (
  voice: Voice,
  part: Part,
  chords: Chord[],
  threes: Stretch[],
  place: Place,
  spelled: (pitch: number) => Spelled,
  near: (at: number) => number
) =>
  chords.flatMap((chord, index) => {
    let before = chord.from;
    const from = near(chord.at);
    const next = chords[index + 1];
    if (next && near(next.at) === from) {
      const heads = chord.notes.map((note) => ({ ...spelled(note.pitch), note })).sort(byLine);
      return [{ at: chord.at, length: next.at - chord.at, value: GRACE, voice, part, heads, tied: !!before, grace: true }];
    }
    return split(from, near(chord.stop), place.pulse, place.beat, threes).map((moment): Sign => {
      const piece = moment.at === from ? { ...moment, at: chord.at } : moment;
      const old = before && before.heads.filter((head) => chord.notes.includes(head.note));
      const heads: Head[] = old
        ? old.map(({ line, alter, note }) => ({ line, alter, note }))
        : chord.notes.map((note) => ({ ...spelled(note.pitch), note })).sort(byLine);
      const sign: Sign = { ...piece, voice, part, heads, tied: !!before };
      if (before) before.tie = sign;
      before = sign;
      return sign;
    });
  });

const addBeams = (signs: Sign[], { pulse, beat }: Place, name: () => number) => {
  const beatOf = (sign: Sign) => Math.floor((sign.at - pulse.origin) / pulse.unit);
  const beamed = (sign: Sign) => sign.value.base > 2 && sign.heads.length > 0 && !sign.grace;
  signs.forEach((sign, index) => {
    const before = signs[index - 1];
    if (!before || !beamed(sign) || !beamed(before) || beatOf(sign) !== beatOf(before)) return;
    if (Math.abs(before.at + before.length - sign.at) > beat / 8) return;
    if (before.beam === undefined) before.beam = name();
    sign.beam = before.beam;
  });
};

const addAccidentals = (signs: Sign[], key: number) => {
  const usual = signature(key);
  const said = new Map<number, number>();
  [...signs]
    .sort((one, other) => one.at - other.at)
    .forEach((sign) => {
      if (sign.tied) return;
      sign.heads.forEach((head) => {
        const now = said.has(head.line) ? said.get(head.line) : usual[head.line % LETTERS];
        if (now !== head.alter) head.accidental = head.alter;
        said.set(head.line, head.alter);
      });
    });
};

// Rests that both parts have at once are written once.
const joinRests = (signs: Sign[]): Sign[] => {
  const rests = signs.filter((sign) => sign.heads.length === 0);
  const twin = (sign: Sign) => rests.some((other) => other.part !== sign.part && other.at === sign.at && other.length === sign.length);
  return signs
    .filter((sign) => sign.heads.length > 0 || sign.part !== 'down' || !twin(sign))
    .map((sign) => (sign.heads.length === 0 && twin(sign) ? { ...sign, part: 'alone' as Part } : sign));
};

// What goes on over the barline: the tune, a chord that came before the beat and, if it is written how
// long they last, basses. The others only ring.
const carriedOver = (signs: Sign[], { measure, pulse, beat, held }: Place): Carried[] =>
  (['upper', 'middle', 'bass', 'line'] as Voice[]).flatMap((voice) => {
    const last = signs.filter((sign) => sign.voice === voice && sign.heads.length > 0).pop();
    if (!last || last.at + last.length !== measure.stop) return [];
    const long = last.heads.some((head) => head.note.stop >= measure.stop + beat / 2);
    const early = !last.tied && modulo(last.at - pulse.origin, pulse.unit) !== 0;
    const tune = last.heads.some((head) => head.note.tune);
    const deep = last.heads[0].note.pitch < BASS_BELOW;
    const lasts = tune || voice === 'bass' || (voice === 'line' && deep);
    const again = last.tied && last.at === measure.start;
    if (!long || !(held ? lasts || early : (tune || early) && !again)) return [];
    const lined = tune || !deep ? 'upper' : 'bass';
    return [{ sign: last, voice: voice === 'line' ? lined : voice }];
  });

const RINGING = 0.5;

const rings = (signs: Sign[], beat: number) => {
  const others = signs.filter((sign) => sign.voice !== 'bass' && !sign.tie && !sign.tied);
  const heads = others.flatMap((sign) =>
    sign.heads.filter((head) => !head.note.tune).map((head) => head.note.stop - sign.at - sign.length >= beat / 2)
  );
  return heads.length > 0 && heads.filter(Boolean).length >= heads.length * RINGING;
};

const stepsIn = (tab: TabData): Step[][] => {
  let from = 0;
  return tab.measures.map((measure) => {
    const found: Step[] = [];
    while (from < tab.steps.length && tab.steps[from].at < measure.stop) {
      if (tab.steps[from].at >= measure.start && tab.steps[from].notes.length > 0) found.push(tab.steps[from]);
      from += 1;
    }
    return found;
  });
};

const WHOLE: Value = { base: 0, dotted: false, triplet: false };

// held writes the real length of basses and of the tune, with ties over as many barlines as it takes. Without it
// a page is easier to read.
export const notate = (tab: TabData, held = false): Bar[] => {
  const { beat } = tab;
  const steps = stepsIn(tab);
  const keys = keysOf(tab, steps);
  let meter = '';
  let names = 0;
  let carried: Carried[] = [];
  const name = () => {
    names += 1;
    return names;
  };

  const bars = tab.measures.map((measure, index): Bar => {
    const pulse = pulseOf(measure, beat, index === 0);
    const place = { measure, pulse, beat, held };
    const key = keys[index];
    const spelled = speller(steps[index], steps[index + 1] || [], key);
    const voices = writtenVoices(steps[index], carried, place);
    const present = (Object.keys(voices) as Voice[]).filter((voice) => voices[voice]!.length > 0);

    const parts = partsOf(voices);
    const signs = present.flatMap((voice) => {
      const chords = voices[voice]!;
      const part = parts[voice];
      const onsets = chords.map((chord) => chord.at);
      const near = readable(onsets, place);
      const threes = triplets(onsets.map(near), measure, pulse, beat);
      const mine = signsOf(voice, part, chords, threes, place, spelled, near);
      // Voices with their stems the same way share their rests: a silence is only one if both have it.
      const alike = present.filter((other) => parts[other] === part);
      if (alike[alike.length - 1] === voice) {
        const silent = gaps(alike.flatMap((other) => voices[other]!), measure).filter((gap) => gap.stop - gap.start >= beat / 8);
        silent.forEach((gap) =>
          split(gap.start, gap.stop, pulse, beat, threes, true).forEach((piece) =>
            mine.push({ ...piece, voice, part, heads: [], tied: false })
          )
        );
        mine.sort((one, other) => one.at - other.at);
      }
      addBeams(mine, place, name);
      threes.forEach((three) => {
        const triplet = name();
        mine.filter((sign) => sign.value.triplet && sign.at >= three.start && sign.at < three.stop).forEach((sign) => Object.assign(sign, { triplet }));
      });
      return mine;
    });
    if (signs.length === 0) {
      signs.push({ at: measure.start, length: measure.stop - measure.start, value: WHOLE, voice: 'line', part: 'alone', heads: [], tied: false, full: true });
    }
    addAccidentals(signs, key);
    // Ties are added later, so whether something goes on is known only then.
    const ringing = held && rings(signs, beat);
    carried = index + 1 < tab.measures.length ? carriedOver(signs, place) : [];

    const changed = legible(measure.meter) && String(measure.meter) !== meter;
    if (changed) meter = String(measure.meter);
    return { signs: joinRests(signs), key, meter: changed ? measure.meter : undefined, rings: ringing };
  });
  // One measure that doesn't ring isn't worth a new sign after it.
  return bars.map((bar, index) => ({ ...bar, rings: bar.rings || !!(bars[index - 1]?.rings && bars[index + 1]?.rings) }));
};
