import { frequencyOf, pluckString } from '../src/library/guitarSound';
import { dronesOf, loudnessOf, perform, phrasesOf } from '../src/library/performance';
import { Note, TabData } from '../src/library/types';

const BEAT = 48;
const BAR = BEAT * 4;

const note = (string: number, fret: number, pitch: number, stop: number, tune = false): Note => ({ string, fret, pitch, stop, tune });

// Quarter notes over a low open string, with a long note at the end of every fourth measure.
const song = (more: Partial<TabData> = {}): TabData => {
  const measures = Array.from({ length: 12 }, (_, index) => ({
    number: index + 1,
    start: index * BAR,
    stop: (index + 1) * BAR,
    meter: [4, 4] as [number, number],
  }));
  const steps = measures.flatMap(({ start }, index) =>
    (index % 4 === 3 ? [0] : [0, 1, 2, 3]).map((beat) => ({
      at: start + beat * BEAT,
      notes: [
        ...(beat === 0 ? [note(1, 0, 45, start + BEAT)] : []),
        note(5, 1 + beat, 65 + beat, index % 4 === 3 ? start + BAR : start + (beat + 1) * BEAT, true),
      ],
    }))
  );
  return { title: '', beat: BEAT, tuning: [40, 45, 50, 55, 59, 64], capo: 0, key: 0, difficulty: 1, grade: 1, hardest: [], tempos: [[0, 60]], measures, cues: [], steps, ...more };
};

const tuneAt = (tab: TabData, at: number) => perform(tab).steps.find((step) => step.at === at)!.strikes.find((one) => one.tune)!;

test('hears a phrase end on a long note', () => {
  expect(phrasesOf(song())).toEqual([0, 4 * BAR, 8 * BAR]);
});

test('plays the dynamics that are written, and grows between them', () => {
  const loud = loudnessOf(song({ cues: [{ at: 0, dynamic: 'p' }, { at: BAR, words: 'cresc.' }, { at: 3 * BAR, dynamic: 'f' }] }));
  expect(loud(0)).toBeLessThan(0.5);
  expect(loud(BAR)).toBeCloseTo(loud(0));
  expect(loud(2 * BAR)).toBeGreaterThan(loud(BAR) + 0.1);
  expect(loud(3 * BAR)).toBeGreaterThan(0.7);
});

test('a sudden change stays sudden', () => {
  const loud = loudnessOf(song({ cues: [{ at: 0, dynamic: 'p' }, { at: 3 * BAR, dynamic: 'f' }] }));
  expect(loud(3 * BAR - 2)).toBeCloseTo(loud(0));
});

test('the tune sings over the rest, and a phrase grows in the middle', () => {
  const [first] = perform(song()).steps;
  const [bass, tune] = first.strikes;
  expect(tune.force).toBeGreaterThan(bass.force);
  expect(bass.shift).toBeLessThan(tune.shift);
  expect(tuneAt(song(), 2 * BAR).force).toBeGreaterThan(tuneAt(song(), 0).force);
});

test('an open string rings on until something needs it', () => {
  const [bass] = perform(song()).steps[0].strikes;
  expect(bass.until).toBeGreaterThan(BEAT);
  expect(bass.until).toBeLessThanOrEqual(BAR);
});

test('slows down where it says so and at the end, unless the beat is steady', () => {
  const tab = song({ cues: [{ at: 4 * BAR, words: 'rit.' }, { at: 6 * BAR, words: 'a tempo' }] });
  const long = (freely: boolean, bar: number) => {
    const { timing } = perform(tab, freely);
    return timing.secondsAt((bar + 1) * BAR) - timing.secondsAt(bar * BAR);
  };
  expect(long(true, 5)).toBeGreaterThan(long(true, 6) * 1.1);
  expect(long(true, 11)).toBeGreaterThan(long(true, 9) * 1.08);
  [0, 5, 11].forEach((bar) => expect(long(false, bar)).toBeCloseTo(4));
});

test('does not hurry twice where the tempos of the tab change already', () => {
  const tempos: [number, number][] = [[0, 60], [4 * BAR, 66], [5 * BAR, 72], [6 * BAR, 80]];
  const seconds = (more: Partial<TabData>) => perform(song({ tempos, ...more }), true).timing.secondsAt(5 * BAR);
  expect(seconds({ cues: [{ at: 4 * BAR, words: 'accel.' }] })).toBeCloseTo(seconds({}));
});

test('is the same every time', () => {
  expect(perform(song()).steps).toEqual(perform(song()).steps);
});

// How much of a frequency is in a part of a sound.
const amount = (samples: Float32Array, rate: number, frequency: number, from: number, seconds: number) => {
  let across = 0;
  let along = 0;
  const count = Math.round(seconds * rate);
  for (let index = 0; index < count; index += 1) {
    const turn = (2 * Math.PI * frequency * index) / rate;
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / count);
    across += window * samples[Math.round(from * rate) + index] * Math.cos(turn);
    along += window * samples[Math.round(from * rate) + index] * Math.sin(turn);
  }
  return Math.hypot(across, along) / count;
};

test.each([40, 59, 76])('string %i is in tune, and gets rounder as it rings', (pitch) => {
  const rate = 44100;
  const samples = pluckString({ pitch, place: 0.2, seed: 1 }, rate);
  const root = frequencyOf(pitch);
  const [flat, right, sharp] = [-12, 0, 12].map((cents) => amount(samples, rate, root * 2 ** (cents / 1200), 0.1, 0.9));
  expect(right).toBeGreaterThan(flat);
  expect(right).toBeGreaterThan(sharp);

  const bright = (from: number) => amount(samples, rate, root * 4, from, 0.2) / amount(samples, rate, root, from, 0.2);
  expect(bright(0.6)).toBeLessThan(bright(0.02));
});

const shaped = (character: 'bright' | 'somber', phrases = [0, 2 * BAR]) => song({ shape: { character, phrases } });

test('takes its phrases from mertz', () => {
  expect(phrasesOf(shaped('bright'))).toEqual([0, 2 * BAR]);
});

test('bends the time of somber music further than that of bright music', () => {
  const bend = (tab: TabData) => {
    const { timing } = perform(tab);
    const waits = tab.measures.slice(0, 2).map((one) => timing.secondsAt(one.stop - 1) - timing.secondsAt(one.start));
    return Math.abs(waits[1] - waits[0]);
  };
  expect(bend(shaped('somber'))).toBeGreaterThan(bend(shaped('bright')));
});

test('slows down to the end', () => {
  const tab = shaped('bright');
  const { timing } = perform(tab);
  const end = tab.measures[tab.measures.length - 1].stop;
  const last = timing.secondsAt(end) - timing.secondsAt(end - tab.beat);
  expect(last).toBeGreaterThan(1.15 * (timing.secondsAt(BAR + tab.beat) - timing.secondsAt(BAR)));
});

test('plays a note that keeps coming back more softly than one that is new', () => {
  const steps = song().steps.map((step, index) => ({ ...step, notes: [note(3, 0, index < 6 ? 55 : 50 + (index % 5), step.at + BEAT), ...step.notes] }));
  const tab = song({ steps });
  expect(dronesOf(tab).has(`0:55`)).toBe(false);
  expect(dronesOf(tab).has(`${BEAT}:55`)).toBe(true);
  const force = (at: number) => perform(tab).steps.find((step) => step.at === at)!.strikes.find((one) => one.string === 3)!.force;
  expect(force(BEAT)).toBeLessThan(0.75 * force(0));
});
