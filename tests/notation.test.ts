import { draw, engrave, SPACE, staffBoxes, startWidth, temposOf, yOf } from '../src/library/engraving';
import { barresOf, worthShowing } from '../src/library/leftHand';
import { lines } from '../src/library/layout';
import { keysOf, notate, pulseOf, Sign, spell, split } from '../src/library/notation';
import { Measure, Note, TabData } from '../src/library/types';

const BEAT = 48;
const OPEN = [40, 45, 50, 55, 59, 64];

// [tick, pitch, stop], with a * for the tune.
type Played = [number, number, number, string?];

const noteOf = ([, pitch, stop, tune]: Played): Note => {
  const string = OPEN.reduce((best, open, index) => (open <= pitch ? index : best), 0);
  return { string, fret: pitch - OPEN[string], pitch, stop, tune: tune === '*' || undefined };
};

const tabOf = (played: Played[], meter: [number, number] = [4, 4], count = 1, more: Partial<TabData> = {}): TabData => {
  const length = (meter[0] * BEAT * 4) / meter[1];
  const ats = Array.from(new Set(played.map(([at]) => at))).sort((one, other) => one - other);
  return {
    title: '',
    beat: BEAT,
    tuning: OPEN,
    capo: 0,
    key: 1,
    difficulty: 1,
    grade: 1,
    hardest: [],
    tempos: [[0, 60]],
    measures: Array.from({ length: count }, (_, index) => ({ number: index + 1, start: index * length, stop: (index + 1) * length, meter })),
    cues: [],
    steps: ats.map((at) => ({ at, notes: played.filter((one) => one[0] === at).map(noteOf) })),
    ...more,
  };
};

const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const nameOf = (pitch: number, key: number, rises = false) => {
  const { line, alter } = spell(pitch, key, rises);
  return `${NAMES[line % 7]}${['bb', 'b', '', '#', 'x'][alter + 2]}`;
};

// Such as "q." for a dotted quarter note and "r8" for an eighth rest.
const valueOf = ({ value, heads }: Pick<Sign, 'value' | 'heads'>) =>
  `${heads.length ? '' : 'r'}${2 ** value.base}${value.dotted ? '.' : ''}${value.triplet ? 't' : ''}`;
const valuesIn = (signs: Sign[]) => signs.map(valueOf).join(' ');
const voiceIn = (signs: Sign[], voice: string) => signs.filter((sign) => sign.voice === voice);

const measure = (meter: [number, number]): Measure => ({ number: 1, start: 0, stop: (meter[0] * BEAT * 4) / meter[1], meter });
const cut = (from: number, to: number, meter: [number, number] = [4, 4], rest = false) =>
  split(from, to, pulseOf(measure(meter), BEAT), BEAT, [], rest).map(({ length }) => length);

describe('spelling', () => {
  test('stays close to the key', () => {
    expect([60, 61, 63, 66, 68, 70].map((pitch) => nameOf(pitch, 0))).toEqual(['C', 'C#', 'Eb', 'F#', 'G#', 'Bb']);
    expect(nameOf(61, -1)).toBe('C#');
    expect([61, 63, 68].map((pitch) => nameOf(pitch, -4))).toEqual(['Db', 'Eb', 'Ab']);
  });

  test('raises a note that leads up', () => {
    expect(nameOf(63, 0, true)).toBe('D#');
    expect([nameOf(67, 5, true), nameOf(67, 5)]).toEqual(['Fx', 'G']);
  });

  test('keeps the pitch and writes it an octave higher', () => {
    const semitones = [0, 2, 4, 5, 7, 9, 11];
    for (let key = -6; key <= 6; key += 1) {
      for (let pitch = 36; pitch < 90; pitch += 1) {
        const { line, alter } = spell(pitch, key);
        expect(Math.floor(line / 7) * 12 + semitones[line % 7] + alter).toBe(pitch);
      }
    }
    // The open first string is in the top space.
    expect(yOf(spell(64, 0).line)).toBe(SPACE / 2);
  });
});

describe('keys', () => {
  const scale = (tonic: number, from: number): Played[] =>
    [0, 2, 4, 5, 7, 9, 11, 12].map((step, index) => [from + index * 24, tonic + step, from + index * 24 + 24]);

  test('takes the one in the data', () => {
    expect(keysOf(tabOf(scale(60, 0), [4, 4], 1, { key: 3 }))).toEqual([3]);
    expect(keysOf(tabOf(scale(60, 0), [4, 4], 2, { keys: [[0, -4], [192, 5]] }))).toEqual([-4, 5]);
  });

  test('finds the fewest accidentals where the data has none, and where that changes', () => {
    const played = Array.from({ length: 32 }, (_, index) => scale(index < 16 ? 56 : 59, index * 192)).flat();
    const keys = keysOf(tabOf(played, [4, 4], 32, { key: 0 }));
    expect([keys[0], keys[15], keys[16], keys[31]]).toEqual([-4, -4, 5, 5]);
  });

  test('leaves A minor alone', () => {
    const played: Played[] = [57, 59, 60, 62, 64, 65, 68, 69].map((pitch, index) => [index * 24, pitch, index * 24 + 24]);
    expect(keysOf(tabOf(played, [4, 4], 1, { key: 0 }))).toEqual([0]);
  });
});

describe('note values', () => {
  test('show the beats', () => {
    expect(cut(0, 192)).toEqual([192]);
    expect(cut(0, 72)).toEqual([72]);
    expect(cut(24, 72)).toEqual([48]);
    expect(cut(36, 96)).toEqual([12, 48]);
    expect(cut(24, 144)).toEqual([24, 96]);
    expect(cut(0, 120)).toEqual([96, 24]);
  });

  test('count three to a beat in 6/8', () => {
    expect(cut(0, 72, [6, 8])).toEqual([72]);
    expect(cut(0, 96, [6, 8])).toEqual([72, 24]);
    expect(cut(24, 72, [6, 8])).toEqual([48]);
  });

  test('leave rests plain', () => {
    expect(cut(0, 144, [4, 4], true)).toEqual([96, 48]);
    expect(cut(48, 192, [4, 4], true)).toEqual([48, 96]);
    expect(cut(48, 144, [3, 4], true)).toEqual([48, 48]);
  });

  test('go to the next note, whether a string rings or a hand leaves early', () => {
    const [{ signs }] = notate(tabOf([[0, 64, 400], [48, 65, 60], [96, 67, 192]]));
    expect(valuesIn(signs)).toBe('4 4 2');
    expect(signs.some((sign) => sign.tie)).toBe(false);
  });

  test('leave a silence that starts on a beat', () => {
    const [{ signs }] = notate(tabOf([[0, 64, 48], [96, 65, 192]]));
    expect(valuesIn(signs)).toBe('4 r4 2');
  });

  test('mark triplets, of eighths, of sixteenths in half a beat and of quarters', () => {
    const run = (ats: number[]) => notate(tabOf(ats.map((at, index) => [at, 64 + index, ats[index + 1] || 96] as Played), [2, 4]))[0].signs;
    expect(valuesIn(run([0, 16, 32, 48]))).toBe('8t 8t 8t 4');
    expect(valuesIn(run([0, 24, 32, 40, 48]))).toBe('8 16t 16t 16t 4');
    expect(valuesIn(run([0, 16, 24, 32, 48]))).toBe('8t 16t 16t 8t 4');
    expect(valuesIn(run([0, 32, 64]))).toBe('4t 4t 4t');
    expect(new Set(run([0, 32, 64]).map((sign) => sign.triplet)).size).toBe(1);
  });

  test('round what no simple rhythm has', () => {
    expect(valuesIn(notate(tabOf([[0, 64, 20], [20, 65, 48], [48, 64, 96]], [2, 4]))[0].signs)).toBe('8 8 4');
  });
});

test('a note right before another is small and not counted', () => {
  const [{ signs }] = notate(tabOf([[0, 44, 4], [4, 45, 96]], [2, 4]));
  expect(signs.map((sign) => !!sign.grace)).toEqual([true, false]);
  expect(valueOf(signs[1])).toBe('2');
});

describe('voices', () => {
  const song: Played[] = [
    [0, 40, 192],
    [0, 67, 96, '*'],
    [48, 55, 96],
    [96, 69, 192, '*'],
    [96, 55, 144],
    [144, 57, 192],
  ];

  test('are the tune, a held bass and what is between', () => {
    const [{ signs }] = notate(tabOf(song));
    expect(valuesIn(voiceIn(signs, 'upper'))).toBe('2 2');
    expect(valuesIn(voiceIn(signs, 'middle'))).toBe('4 4 4');
    expect(valuesIn(voiceIn(signs, 'bass'))).toBe('1');
    expect(signs.every((sign) => sign.part === (sign.voice === 'upper' ? 'up' : 'down'))).toBe(true);
  });

  test('without a tune are an upper part and the bass', () => {
    const [{ signs }] = notate(tabOf([[0, 40, 96], [0, 64, 48], [48, 62, 96], [96, 45, 192], [96, 60, 192]]));
    expect(valuesIn(voiceIn(signs, 'bass'))).toBe('2 2');
    expect(valuesIn(voiceIn(signs, 'upper'))).toBe('4 4 2');
  });

  test('are one for a scale through all strings', () => {
    const [{ signs }] = notate(tabOf([40, 45, 50, 55, 59, 64, 67, 69].map((pitch, index) => [index * 24, pitch, index * 24 + 24])));
    expect(new Set(signs.map((sign) => sign.voice))).toEqual(new Set(['line']));
  });

  test('turn the tune down where it sings under the accompaniment', () => {
    const [{ signs }] = notate(tabOf([[0, 60, 192, '*'], [0, 72, 96], [96, 74, 192]]));
    expect(voiceIn(signs, 'upper').map((sign) => sign.part)).toEqual(['down']);
    expect(voiceIn(signs, 'middle').map((sign) => sign.part)).toEqual(['up', 'up']);
  });

  test('keep the thumb out of a tremolo', () => {
    const played = Array.from({ length: 16 }, (_, index): Played => [index * 6, index % 4 === 0 ? 45 + index / 4 : 64, index * 6 + 6]);
    const [{ signs }] = notate(tabOf(played, [2, 4]));
    expect(valuesIn(voiceIn(signs, 'bass'))).toBe('8 8 8 8');
    expect(valuesIn(voiceIn(signs, 'upper')).slice(0, 15)).toBe('r32 32 32 32 r3');
  });
});

describe('ties', () => {
  const long: Played[] = [[0, 40, 480], [0, 64, 48, '*'], [48, 65, 192, '*'], [192, 64, 384, '*'], [384, 67, 576, '*']];

  test('hold basses over barlines only if they are asked for', () => {
    const tied = (held: boolean) => notate(tabOf(long, [4, 4], 3), held).flatMap(({ signs }) => voiceIn(signs, 'bass').filter((sign) => sign.heads.length));
    expect(tied(false)).toHaveLength(1);
    expect(tied(true).map((sign) => sign.length)).toEqual([192, 192, 96]);
    expect(tied(true).map((sign) => sign.tied)).toEqual([false, true, true]);
  });

  test('hold the tune over a barline', () => {
    const [first, second] = notate(tabOf([[0, 64, 144, '*'], [144, 65, 240, '*'], [240, 67, 384, '*']], [4, 4], 2));
    const last = first.signs[first.signs.length - 1];
    expect(last.tie).toBe(second.signs[0]);
  });
});

describe('beams and accidentals', () => {
  test('beams stay within a beat', () => {
    const run = (meter: [number, number]) =>
      notate(tabOf([0, 1, 2, 3, 4, 5].map((index) => [index * 24, 64 + (index % 2), index * 24 + 24] as Played), meter))[0].signs.map((sign) => sign.beam);
    const sizes = (beams: (number | undefined)[]) => Array.from(new Set(beams)).map((beam) => beams.filter((one) => one === beam).length);
    expect(sizes(run([3, 4]))).toEqual([2, 2, 2]);
    expect(sizes(run([6, 8]))).toEqual([3, 3]);
  });

  test('accidentals last for a measure, and naturals take them back', () => {
    const played: Played[] = [[0, 61, 48], [48, 61, 96], [96, 60, 192], [192, 61, 384]];
    const said = notate(tabOf(played, [4, 4], 2)).map(({ signs }) => signs.map((sign) => sign.heads[0]?.accidental));
    expect(said).toEqual([[1, undefined, 0], [1]]);
  });
});

describe('the page', () => {
  const played: Played[] = [[0, 40, 192], [0, 61, 24], [0, 63, 24], [0, 66, 24], [24, 64, 96], [96, 63, 192], [192, 40, 384], [192, 64, 384]];
  const tab = tabOf(played, [4, 4], 2, { cues: [{ at: 0, words: 'softly', dynamic: 'p' }] });
  const engraved = engrave(notate(tab));
  const [line] = lines(staffBoxes(tab, engraved), 700, () => startWidth(1));

  test('fills the line and has notes over their frets', () => {
    const last = line[line.length - 1];
    expect(last.x + last.width).toBeCloseTo(700);
    line.forEach((box) => box.steps.forEach((step) => expect(box.marks!.find((mark) => mark.at === step.step.at)!.x).toBeCloseTo(step.x)));
  });

  test('keeps accidentals off each other and off the heads', () => {
    const [moment] = engraved[0].moments;
    const { accidentals, heads } = moment;
    expect(accidentals.length).toBeGreaterThan(1);
    accidentals.forEach((one, index) => {
      heads.forEach((x) => expect(one.x).toBeLessThan(x - SPACE / 2));
      accidentals.slice(index + 1).forEach((other) => expect(Math.abs(one.line - other.line) >= 6 || Math.abs(one.x - other.x) >= SPACE).toBe(true));
    });
  });

  test('puts the heads of a second next to each other', () => {
    const [moment] = engrave(notate(tabOf([[0, 64, 192], [0, 66, 192]])))[0].moments;
    const [one, other] = Array.from(moment.heads.values());
    expect(Math.abs(one - other)).toBeGreaterThan(SPACE);
  });

  test('says words over the staff and dynamics under it', () => {
    const drawing = draw(tab, line, engraved, { end: 700, barres: [], tempos: temposOf(tab) });
    const label = (kind: string) => drawing.labels.find((one) => one.kind === kind)!;
    expect(label('words').y).toBeLessThan(0);
    expect(label('dynamic').y).toBeGreaterThan(4 * SPACE);
    expect(drawing.ink).not.toMatch(/NaN|undefined/);
    expect(drawing.stems).not.toMatch(/NaN|undefined/);
  });

  test('writes only tempos that stay', () => {
    const tempos: [number, number][] = [[0, 60], [192, 90], [240, 61], [768, 120]];
    expect(temposOf(tabOf([[0, 64, 48]], [4, 4], 8, { tempos })).map(({ text }) => text)).toEqual(['= 60', '= 120']);
  });
});

describe('the left hand', () => {
  const fretted = (at: number, notes: [number, number, number, number][]) => ({
    at,
    notes: notes.map(([string, fret, finger, stop]): Note => ({ string, fret, finger, stop, pitch: OPEN[string] + fret })),
  });

  test('has its fingers where it moves, not at notes that follow from them', () => {
    const steps = [fretted(0, [[5, 1, 1, 24]]), fretted(24, [[5, 3, 3, 48]]), fretted(48, [[5, 7, 1, 72]]), fretted(72, [[5, 7, 1, 96]])];
    const shown = worthShowing(tabOf([], [2, 4], 1, { steps }));
    expect(steps.map((step) => shown.has(step.notes[0]))).toEqual([true, false, true, false]);
  });

  test('holds a barre while its strings sound, but not where a finger jumps', () => {
    const held = [fretted(0, [[0, 3, 1, 96]]), fretted(24, [[4, 3, 1, 96]])];
    const jump = [fretted(0, [[0, 3, 1, 24]]), fretted(24, [[4, 3, 1, 96]])];
    expect(barresOf(tabOf([], [2, 4], 1, { steps: held }))).toEqual([{ from: 0, to: 24, fret: 3, half: false }]);
    expect(barresOf(tabOf([], [2, 4], 1, { steps: jump }))).toEqual([]);
  });
});
