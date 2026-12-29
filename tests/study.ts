import type { TabData } from '../src/library/types.ts';

const note = (string: number, fret: number, stop: number, pluck: string) => ({ string, fret, pitch: 40 + fret, stop, pluck });

// Two measures of 4/4 with the same plucking, the second twice as slow.
export const tab: TabData = {
  title: 'Study',
  beat: 48,
  tuning: [40, 45, 50, 55, 59, 64],
  capo: 0,
  key: 0,
  difficulty: 2,
  grade: 3,
  hardest: [],
  tempos: [
    [0, 60],
    [192, 30],
  ],
  measures: [
    { number: 1, start: 0, stop: 192, meter: [4, 4] },
    { number: 2, start: 192, stop: 384, meter: [4, 4] },
  ],
  cues: [],
  steps: [0, 1].flatMap((measure) =>
    [0, 24, 48, 96].map((at) => ({ at: measure * 192 + at, notes: [note(at === 0 ? 0 : 5, 10, measure * 192 + 192, 'p')] }))
  ),
};
