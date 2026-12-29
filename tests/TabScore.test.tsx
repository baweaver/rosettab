import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TabData } from '../src/library/types';
import TabScore, { View } from '../src/pages/TabScore';

const note = (string: number, fret: number, pitch: number, stop: number) => ({ string, fret, pitch, stop, finger: 2, pluck: 'm' });

const tab: TabData = {
  title: 'Study',
  beat: 48,
  tuning: [40, 45, 50, 55, 59, 64],
  capo: 0,
  key: 1,
  difficulty: 2,
  grade: 3,
  hardest: [],
  tempos: [[0, 60]],
  measures: [
    { number: 1, start: 0, stop: 192, meter: [4, 4] },
    { number: 2, start: 192, stop: 384, meter: [4, 4] },
  ],
  cues: [{ at: 0, words: 'dolce', dynamic: 'mf' }],
  steps: [0, 96, 192, 288].map((at) => ({ at, notes: [note(5, 3, 67, at + 96)] })),
};

const show = (view: View, more: Partial<React.ComponentProps<typeof TabScore>> = {}) =>
  renderToStaticMarkup(
    <TabScore
      tab={tab}
      tick={0}
      playing={false}
      zoom={1}
      shows={{ plucking: true, fingers: false, tune: true, view }}
      loop={null}
      onPick={() => undefined}
      {...more}
    />
  );

const count = (html: string, name: string) => html.split(`class="${name}"`).length - 1;

test('shows the notes, the tab or both', () => {
  const heads = (view: View) => [count(show(view), 'score-ink') > 0, count(show(view), 'score-fret')];
  expect(heads('tab')).toEqual([false, 4]);
  expect(heads('notes')).toEqual([true, 0]);
  expect(heads('both')).toEqual([true, 4]);
});

test('draws an arc with its letter over a note that the left hand plays by itself', () => {
  const steps = [3, 5, 3, 3].map((fret, index) => ({
    at: index * 96,
    notes: [{ ...note(5, fret, 64 + fret, index * 96 + 96), slur: [undefined, 'hammer-on', 'pull-off', undefined][index] }],
  }));
  const html = show('tab', { tab: { ...tab, steps } });
  expect(count(html, 'score-slur-tab')).toBe(2);
  expect(Array.from(html.matchAll(/score-slur-letter"[^>]*>(.)</g), (match) => match[1])).toEqual(['h', 'p']);
});

test('has words in all of them', () => {
  (['notes', 'tab', 'both'] as View[]).forEach((view) => expect(show(view)).toContain('dolce'));
});
