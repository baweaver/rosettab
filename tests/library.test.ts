import { boxes, lines, stems } from '../src/library/layout';
import { gradeName, plain, reasonFor, searchText, strainName } from '../src/library/library';
import { Timing } from '../src/library/performance';
import { secondsAt } from '../src/library/player';
import { LibraryIndex } from '../src/library/types';
import { tab } from './study';

const index: LibraryIndex = {
  audience: 'public',
  composers: [
    { slug: 'robert-schumann', name: 'Robert Schumann', era: 'Romantic', region: 'Germany' },
    { slug: 'edvard-grieg', name: 'Edvard Grieg', era: 'Romantic', region: 'Norway' },
  ],
  eras: [{ slug: 'romantic', name: 'Romantic', from: 1800, to: 1910 }],
  pieces: ['robert-schumann', 'edvard-grieg'].map((composer, at) => ({
    slug: `piece-${at}`,
    title: at === 0 ? 'Träumerei' : 'Arietta',
    composer,
    key: 'C major',
    tuning: { name: 'Drop D', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
    measures: 24,
    seconds: 100,
    use: 'any',
    versions: [{ id: 'main', label: 'Main', difficulty: 4, grade: at === 0 ? 6 : 2, data: '', files: {} }],
    source: { name: '', url: '', owner: ['Somebody'], arranger: ['Somebody'], license: 'CC0', arrangement: 'CC BY 4.0' },
  })),
};

test('turns ticks into seconds and back, over a change of tempo', () => {
  expect(secondsAt(tab, 192)).toBeCloseTo(4);
  expect(secondsAt(tab, 240)).toBeCloseTo(6);
  expect(new Timing(tab).secondsAt(240)).toBeCloseTo(6);
  expect(new Timing(tab).tickAt(6)).toBeCloseTo(240);
});

test('shows the plucking only where it changes', () => {
  expect(boxes(tab).map((box) => box.letters)).toEqual([true, false]);
});

test('says over a measure where the tempo starts to change, and what it ends at', () => {
  const stop = tab.measures[0].stop;
  const long = Array.from({ length: 8 }, (_, index) => ({ ...tab.measures[0], number: index + 1, start: index * stop, stop: (index + 1) * stop }));
  const faster = { ...tab, measures: long, tempos: [[0, 60], [2 * stop, 66], [3 * stop, 80]] as [number, number][], cues: [{ at: 2 * stop, words: 'accel.' }] };
  expect(boxes(faster).map((box) => box.words)).toEqual(['♩ = 60', undefined, 'accel.', '♩ = 80', undefined, undefined, undefined, undefined]);
});

test('fills a line from edge to edge, and breaks it when there is no room', () => {
  const [line] = lines(boxes(tab), 900);
  expect(line[1].x + line[1].width).toBeCloseTo(900);
  expect(lines(boxes(tab), 120)).toHaveLength(2);
});

test('finds the note values', () => {
  const [first] = boxes(tab);
  expect(stems(tab, first).map((stem) => stem.flags)).toEqual([1, 1, 0, 0]);
  expect(stems(tab, first)[3].half).toBe(true);
});

test('finds a title without its accents', () => {
  expect(searchText(index.pieces[0])).toContain('traumerei');
  expect(plain('Dvořák')).toBe('dvorak');
});

test('names grades', () => {
  expect([0.4, 5.4, 9.2].map(gradeName)).toEqual(['Grade 1', 'Grade 5', 'Past Grade 8']);
});

test('says how hard a tab is for the hands in a word, and why its grade is high', () => {
  expect([1.5, 2.5, 3.6, 5].map(strainName)).toEqual(['Easy', 'Moderate', 'Demanding', 'Very demanding']);
  expect(reasonFor(9, 3.2, 632)).toMatch(/632 different notes.*easier/);
  expect(reasonFor(9, 4.5, 632)).toMatch(/ask a lot of the hands/);
  expect(reasonFor(4, 4, 80)).toMatch(/isn’t much to learn/);
  expect(reasonFor(4, 2, 80)).toBeUndefined();
});

test('a search finds a German piece by its name, its translation and a plain spelling', () => {
  const piece = { ...index.pieces[0], title: 'Der Erlkönig', translation: 'The Children’s Erlking', opus: 'Op. 49 No. 4' };
  const text = searchText(piece, 'Johannes Brahms');
  ['erlkönig', 'erlkonig', 'Erlkoenig', 'children\'s', 'children’s', 'erlking', 'op. 49', 'johannes'].forEach((word) => expect(text).toContain(plain(word)));
});
