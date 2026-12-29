import type { Measure, Note, Piece, Step, TabData } from './types.ts';
import { creditLines, fullTitle } from './credits.ts';
import { slursOf } from './slurs.ts';
import { temposOf } from './tempos.ts';

// A tab as plain text, for an email, a forum or a text editor. Notes that last longer get more room,
// and the letters above them are their lengths.

const WIDTH = 88;
const STANDARD = [40, 45, 50, 55, 59, 64];
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

// In quarters.
const LENGTHS: [number, string][] = [
  [4, 'W'], [3, 'H.'], [2, 'H'], [1.5, 'Q.'], [1, 'Q'], [0.75, 'E.'], [0.5, 'E'], [0.375, 'S.'], [0.25, 'S'], [0.125, 'T'],
];
const CLOSE = 0.02;
const TRIPLET = 2 / 3;

const near = (one: number, other: number) => Math.abs(one - other) < CLOSE;

// Nothing for a length that has no short name, such as one that a player held freely.
export const lengthName = (quarters: number): string => {
  const plain = LENGTHS.find(([length]) => near(length, quarters));
  if (plain) return plain[1];
  const triplet = LENGTHS.find(([length, name]) => !name.includes('.') && near(length * TRIPLET, quarters));
  return triplet ? `${triplet[1]}3` : '';
};

const stringNames = (tab: TabData) =>
  tab.tuning.map((pitch, index) => (index === tab.tuning.length - 1 && pitch === STANDARD[index] ? 'e' : NAMES[pitch % 12]));

interface Column {
  frets: Map<number, string>;
  above: string;
  below: string;
  width: number;
}

const column = (tab: TabData, step: Step, stop: number, letters: Map<string, string>): Column => {
  const frets = new Map(step.notes.map((note: Note) => [note.string, `${letters.get(`${step.at} ${note.string}`) || ''}${note.label ?? note.fret}`]));
  const above = lengthName((stop - step.at) / tab.beat);
  const below = [...step.notes].sort((one, other) => one.string - other.string).map((note) => note.pluck || '').join('');
  const longest = Math.max(above.length, below.length, ...Array.from(frets.values(), (fret) => fret.length));
  // One more dash each time a note is twice as long.
  const room = Math.max(0, Math.round(Math.log2((stop - step.at) / tab.beat)) + 2);
  return { frets, above, below, width: longest + 1 + room };
};

interface Block {
  words: string;
  above: string;
  strings: string[];
  below: string;
  width: number;
}

const block = (tab: TabData, measure: Measure, words: string, letters: Map<string, string>): Block => {
  const steps = tab.steps.filter((step) => step.at >= measure.start && step.at < measure.stop && step.notes.length > 0);
  const columns = steps.map((step, index) => column(tab, step, steps[index + 1]?.at ?? measure.stop, letters));
  const rest = steps.length === 0 || steps[0].at > measure.start ? 2 : 0;
  const label = [String(measure.number), words].filter(Boolean).join(' ');
  const row = (fill: string, cell: (one: Column) => string) =>
    fill.repeat(1 + rest) + columns.map((one) => cell(one).padEnd(one.width, fill)).join('');
  const width = Math.max(row(' ', () => '').length, label.length + 1);
  return {
    words: label.padEnd(width),
    above: row(' ', (one) => one.above).padEnd(width),
    strings: tab.tuning.map((_, string) => row('-', (one) => one.frets.get(string) || '').padEnd(width, '-')),
    below: row(' ', (one) => one.below).padEnd(width),
    width,
  };
};

const lineOf = (names: string[], blocks: Block[]): string => {
  const margin = Math.max(...names.map((name) => name.length));
  const plain = (row: (one: Block) => string) => `${' '.repeat(margin + 1)}${blocks.map(row).join(' ')}`.trimEnd();
  const strings = names.map((name, string) => `${name.padEnd(margin)}|${blocks.map((one) => one.strings[string]).join('|')}|`);
  return [plain((one) => one.words), plain((one) => one.above), ...strings.reverse(), plain((one) => one.below)]
    .filter((line, index) => index === 0 || line.trim())
    .join('\n');
};

const wordsOf = (tab: TabData, measure: Measure) => {
  const here = ({ at }: { at: number }) => at >= measure.start && at < measure.stop;
  const said = tab.cues.filter((cue) => cue.words && here(cue)).map((cue) => cue.words!);
  return [...said, ...temposOf(tab).filter(here).map((one) => `Q${one.text.replace(/ /g, '')}`)].join(' ');
};

const header = (tab: TabData, piece: Piece, composer: string, version: string) => {
  const names = stringNames(tab);
  const standard = tab.tuning.every((pitch, index) => pitch === STANDARD[index]);
  return [
    fullTitle(piece),
    composer,
    '',
    `Version: ${version}`,
    `Tuning: ${names.join(' ')}${standard ? ' (standard)' : ''}, from the lowest string to the highest`,
    tab.capo > 0 && `Capo: fret ${tab.capo}`,
    Boolean(piece.key) && `Key: ${piece.key}`,
    '',
    'Above: W whole, H half, Q quarter, E eighth, S sixteenth, T thirty-second, . dotted, 3 triplet.',
    'Below: p thumb, i index, m middle, a ring finger.',
    slursOf(tab).length > 0 && 'h is a hammer-on and p before a fret is a pull-off.',
  ].filter((line): line is string => typeof line === 'string');
};

export const textTab = (tab: TabData, piece: Piece, composer: string, version = 'Main'): string => {
  const letters = new Map(slursOf(tab).map((slur) => [`${slur.to} ${slur.string}`, slur.letter]));
  const names = stringNames(tab);
  const lines: Block[][] = [[]];
  let width = 0;
  tab.measures.forEach((measure) => {
    const next = block(tab, measure, wordsOf(tab, measure), letters);
    if (width > 0 && width + next.width > WIDTH) {
      lines.push([]);
      width = 0;
    }
    lines[lines.length - 1].push(next);
    width += next.width + 1;
  });
  return [
    ...header(tab, piece, composer, version),
    '',
    lines.map((blocks) => lineOf(names, blocks)).join('\n\n'),
    '',
    '-'.repeat(40),
    ...creditLines(piece, composer),
    '',
  ].join('\n');
};
