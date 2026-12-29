import { glyph, Glyph, HEAD, WHOLE_HEAD } from './glyphs';
import { Box, boxes, NARROWEST, PAD, width } from './layout';
import { Bar, Head, Sign } from './notation';
import { Barre } from './leftHand';
import { slursOf } from './slurs';
import { Note, TabData } from './types';

export { temposOf } from './tempos';

// Says where everything on a staff goes, and draws it as a few long paths for each line, so that a
// piece of hundreds of measures stays light. y is 0 on the top line.

// Between two lines of the staff.
export const SPACE = 7;
export const STAFF = SPACE * 4;

const HALF = SPACE / 2;
const HEAD_WIDTH = HEAD * SPACE;
// E4 as it is written, on the bottom line.
const BOTTOM_LINE = 30;
const TOP_LINE = 38;
const MIDDLE_LINE = 34;

export const yOf = (line: number) => STAFF - (line - BOTTOM_LINE) * HALF;

const ACCIDENTALS: { [alter: string]: Glyph } = { '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'sharper' };
const ACCIDENTAL_WIDTH = SPACE * 1.02;
// Accidentals of notes that are less than this far apart don't fit above each other.
const ACCIDENTAL_APART = 6;

const flagsOf = (sign: Sign) => Math.max(0, sign.value.base - 2);
const isBlack = (sign: Sign) => sign.value.base >= 2;
const isRest = (sign: Sign) => sign.heads.length === 0;
const highest = (sign: Sign) => sign.heads[sign.heads.length - 1].line;
const lowest = (sign: Sign) => sign.heads[0].line;
const halfWidth = (sign: Sign) => (sign.value.base === 0 ? WHOLE_HEAD * SPACE : HEAD_WIDTH);

// --- what starts together -----------------------------------------------------------

// Whether the stem goes up. A line on its own goes by where its notes are, one beam at a time.
export const stemsUp = (signs: Sign[]): Map<Sign, boolean> => {
  const found = new Map<Sign, boolean>();
  signs.forEach((sign) => {
    if (sign.part !== 'alone' || isRest(sign)) {
      found.set(sign, sign.part === 'up');
      return;
    }
    const group = sign.beam === undefined ? [sign] : signs.filter((one) => one.beam === sign.beam);
    const lines = group.flatMap((one) => one.heads.map((head) => head.line - MIDDLE_LINE));
    found.set(sign, Math.max(...lines) + Math.min(...lines) < 0);
  });
  return found;
};

interface Moment {
  at: number;
  // How far it reaches to each side of its place.
  left: number;
  right: number;
  heads: Map<Head, number>;
  accidentals: { x: number; line: number; alter: number; tune: boolean }[];
  dots: { x: number; line: number }[];
  // Where the stem of each sign belongs, before it goes to the side of the heads.
  shifts: Map<Sign, number>;
  fingers: { x: number; line: number; finger: number }[];
}

const BESIDE = HEAD_WIDTH * 2 + 1;
const STEM_LINES = 10;

// How far a sign with its stem down moves to the right, to make room for one with its stem up.
const besideUpper = (upper: Sign | undefined, other: Sign) => {
  if (!upper || highest(other) <= lowest(upper) - 2) return 0;
  const same = highest(other) === lowest(upper) && other.heads[other.heads.length - 1].alter === upper.heads[0].alter;
  return same && isBlack(upper) && isBlack(other) ? 0 : BESIDE;
};

// The same for one over another that has its stem down too.
const besideLower = (low: Sign, other: Sign) => {
  if (low === other || other.value.base === 0 || oneStem(low, other)) return 0;
  return other.beam !== undefined || lowest(other) - highest(low) < STEM_LINES ? BESIDE : 0;
};

// Two that last as long as each other look like one chord.
const oneStem = (one: Sign, other: Sign) =>
  one.beam === undefined && other.beam === undefined && one.value.base === other.value.base && one.value.dotted === other.value.dotted;

const FINGER = 5;
const FINGER_GAP = 2;
const FINGER_APART = 2;

const arrange = (at: number, all: Sign[], up: Map<Sign, boolean>, shown: Set<Note>): Moment => {
  const signs = all.filter((sign) => sign.at === at && !sign.full);
  const shifts = new Map<Sign, number>();
  const heads = new Map<Head, number>();
  const notes = signs.filter((sign) => !isRest(sign));
  const upper = notes.find((sign) => sign.part === 'up');
  const downs = notes.filter((sign) => sign.part === 'down').sort((one, other) => lowest(one) - lowest(other));
  let left = signs.length > notes.length ? HEAD_WIDTH : 0;
  let right = left;
  notes.forEach((sign) => {
    const aside = sign === upper ? 0 : besideUpper(upper, sign);
    const shift = sign.part === 'down' ? Math.max(aside, besideLower(downs[0], sign)) : aside;
    shifts.set(sign, shift);
    const ups = up.get(sign);
    const order = ups ? sign.heads : [...sign.heads].reverse();
    let turned = false;
    order.forEach((head, index) => {
      const near = index > 0 && Math.abs(head.line - order[index - 1].line) <= 1;
      turned = near && !turned;
      const x = shift + (turned ? (ups ? 1 : -1) * (halfWidth(sign) * 2 - 1) : 0);
      heads.set(head, x);
      left = Math.max(left, halfWidth(sign) - x);
      right = Math.max(right, halfWidth(sign) + x);
    });
    if (ups && flagsOf(sign) > 0 && sign.beam === undefined) right = Math.max(right, HEAD_WIDTH + SPACE * 0.9);
  });

  const columns: number[][] = [];
  const accidentals = notes
    .flatMap((sign) => sign.heads)
    .filter((head) => head.accidental !== undefined)
    .sort((one, other) => other.line - one.line)
    .map((head) => {
      let column = columns.findIndex((lines) => lines.every((line) => Math.abs(line - head.line) >= ACCIDENTAL_APART));
      if (column < 0) column = columns.push([]) - 1;
      columns[column].push(head.line);
      return { x: -left - 1.5 - (column + 0.5) * ACCIDENTAL_WIDTH, line: head.line, alter: head.accidental!, tune: !!head.note.tune };
    });
  if (columns.length > 0) left += 1.5 + columns.length * ACCIDENTAL_WIDTH;

  // A dot is in the space beside its head or over it, clear of the other heads there.
  const dots = new Map<number, number>();
  signs.forEach((sign) => {
    if (!sign.value.dotted) return;
    const lines = isRest(sign) ? [restLine(sign, all)] : sign.heads.map((head) => head.line);
    lines.forEach((line) => {
      const space = line % 2 === 0 ? line + 1 : line;
      const near = notes.flatMap((one) => one.heads.filter((head) => Math.abs(head.line - space) <= 1).map((head) => heads.get(head)! + halfWidth(one)));
      dots.set(space, Math.max(HEAD_WIDTH, ...near) + 3);
    });
  });
  right = Math.max(right, ...Array.from(dots.values()).map((x) => x + 1.5));

  // Fingers are before the accidentals. Those of notes next to each other take turns.
  let columnsOfFingers = 0;
  let before = { line: Infinity, column: 0 };
  const fingers = notes
    .filter((sign) => !sign.tied)
    .flatMap((sign) => sign.heads)
    .filter((head) => shown.has(head.note))
    .sort((one, other) => other.line - one.line)
    .map((head) => {
      const column = before.line - head.line < FINGER_APART && before.column === 0 ? 1 : 0;
      before = { line: head.line, column };
      columnsOfFingers = Math.max(columnsOfFingers, column + 1);
      return { x: -left - FINGER_GAP - column * FINGER, line: head.line, finger: head.note.finger! };
    });
  if (columnsOfFingers > 0) left += FINGER_GAP + columnsOfFingers * FINGER;
  return { at, left, right, heads, accidentals, dots: Array.from(dots).map(([line, x]) => ({ line, x })), shifts, fingers };
};

const REST_AWAY = 5;
// Notes that start less than an eighth note after a rest are close to it.
const NEAR = 24;

// The line that a rest is around: the middle one, or out of the way of the other voice.
const restLine = (rest: Sign, all: Sign[]): number => {
  if (rest.part === 'alone') return MIDDLE_LINE;
  const near = rest.at + Math.min(rest.length, NEAR);
  const others = all.filter((sign) => !isRest(sign) && sign.part !== rest.part && sign.at < near && sign.at + sign.length > rest.at);
  if (rest.part === 'up') {
    const top = Math.max(...others.map(highest), 0);
    return Math.max(TOP_LINE, Math.ceil((top + REST_AWAY) / 2) * 2);
  }
  const low = Math.min(...others.map(lowest), TOP_LINE);
  return Math.min(BOTTOM_LINE, Math.floor((low - REST_AWAY) / 2) * 2);
};

// --- measures -----------------------------------------------------------------------

export interface Engraved {
  bar: Bar;
  up: Map<Sign, boolean>;
  moments: Moment[];
}

// shown has the notes that have their finger beside them.
export const engrave = (bars: Bar[], shown: Set<Note> = new Set()): Engraved[] =>
  bars.map((bar) => {
    const up = stemsUp(bar.signs);
    const ats = Array.from(new Set(bar.signs.map((sign) => sign.at))).sort((one, other) => one - other);
    return { bar, up, moments: ats.map((at) => arrange(at, bar.signs, up, shown)) };
  });

const KEY_STEP = SPACE * 0.95;
const CLEF = SPACE * 3.6;
const METER = SPACE * 2.4;

const keyWidth = (key: number, before = 0) => {
  const signs = key === 0 ? Math.abs(before) : Math.abs(key);
  return signs > 0 ? signs * KEY_STEP + 5 : 0;
};

export const startWidth = (key: number) => CLEF + keyWidth(key);

// The measures with room for their notes, accidentals and rests.
export const staffBoxes = (tab: TabData, engraved: Engraved[]): Box[] =>
  boxes(tab).map((box, index) => {
    const { bar, moments } = engraved[index];
    const before = index > 0 ? engraved[index - 1].bar.key : bar.key;
    const rekeyed = bar.key === before ? 0 : keyWidth(bar.key, before);
    let edge = PAD - HEAD_WIDTH;
    const marks = moments.map((moment, order) => {
      const next = order + 1 < moments.length ? moments[order + 1].at : box.measure.stop;
      const step = box.steps.find((one) => one.step.at === moment.at);
      const digits = step ? Math.max(...step.step.notes.map((note) => (note.label || String(note.fret)).length)) : 1;
      const x = edge + moment.left;
      edge = x + Math.max(moment.right + 2, width(tab, next - moment.at, digits) - HEAD_WIDTH);
      return { at: moment.at, x };
    });
    return {
      ...box,
      width: Math.max(edge + 2, NARROWEST),
      lead: rekeyed + (bar.meter ? METER : 0),
      rekeyed,
      marks,
      steps: box.steps.map((step) => ({ ...step, x: marks.find((mark) => mark.at === step.step.at)?.x || step.x })),
    };
  });

// --- drawing ------------------------------------------------------------------------

export interface Label {
  x: number;
  y: number;
  text: string;
  kind: 'words' | 'dynamic' | 'finger' | 'tuplet' | 'meter' | 'ring' | 'octave' | 'tempo' | 'number' | 'barre';
}

export interface Drawing {
  // To be filled, with the notes of the tune apart.
  ink: string;
  tune: string;
  // To be drawn as thin lines.
  stems: string;
  dashes: string;
  labels: Label[];
  top: number;
  bottom: number;
}

const SHARPS = [38, 35, 39, 36, 33, 37, 34];
const FLATS = [34, 37, 33, 36, 32, 35, 31];
const CLEF_LINE = 32;

const STEM = SPACE * 3.5;
const SHORT_STEM = SPACE * 2.8;
const FLAG_STEP = SPACE * 0.78;
const BEAM = SPACE * 0.46;
const BEAM_STEM = SPACE * 2.6;
const STEEPEST = SPACE;
const EDGE = 0.5;

const fixed = (number: number) => Math.round(number * 100) / 100;

const ruled = (x1: number, y1: number, x2: number, y2: number) => `M${fixed(x1)} ${fixed(y1)}L${fixed(x2)} ${fixed(y2)}`;

// Thick in the middle and thin at the ends. bend is how far the middle is from the ends.
const arc = (x1: number, x2: number, y: number, bend: number) => {
  const long = x2 - x1;
  const inner = bend - Math.sign(bend) * 1.5;
  return (
    `M${fixed(x1)} ${fixed(y)}c${fixed(long * 0.25)} ${fixed(bend * 1.33)} ${fixed(long * 0.75)} ${fixed(bend * 1.33)} ${fixed(long)} 0` +
    `c${fixed(-long * 0.25)} ${fixed(inner * 1.33)} ${fixed(-long * 0.75)} ${fixed(inner * 1.33)} ${fixed(-long)} 0z`
  );
};

interface Options {
  // Where the line ends.
  end: number;
  barres: Barre[];
  tempos: { at: number; text: string }[];
}

class Pen {
  ink = '';
  tune = '';
  stems = '';
  dashes = '';
  labels: Label[] = [];
  private taken: [number, number, number, number][] = [];

  sign(name: Glyph, x: number, y: number, tune = false, size = 1) {
    const path = glyph(name, x, y, SPACE * size);
    if (tune) this.tune += path;
    else this.ink += path;
  }

  // Remembers that something is there, so that words stay away from it.
  take(x1: number, x2: number, top: number, bottom: number) {
    this.taken.push([x1, x2, top, bottom]);
  }

  above(x1: number, x2: number, least: number) {
    return this.taken.reduce((most, [from, to, top]) => (from <= x2 && to >= x1 ? Math.min(most, top) : most), least);
  }

  below(x1: number, x2: number, least: number) {
    return this.taken.reduce((most, [from, to, , bottom]) => (from <= x2 && to >= x1 ? Math.max(most, bottom) : most), least);
  }
}

const GRACE_SIZE = 0.65;

// A small eighth note with a line through its stem.
const drawGrace = (pen: Pen, sign: Sign, x: number) => {
  const stem = x + HEAD_WIDTH * GRACE_SIZE - EDGE;
  const tip = yOf(highest(sign)) - STEM * GRACE_SIZE;
  pen.stems += ruled(stem, yOf(lowest(sign)), stem, tip) + ruled(stem - 3, tip + 8, stem + 5, tip + 3);
  pen.sign('up', stem - EDGE, tip, false, GRACE_SIZE);
  pen.take(stem - 3, stem + 5, tip, yOf(lowest(sign)));
};

const drawKey = (pen: Pen, x: number, key: number, before = 0) => {
  const lines = (key || before) > 0 ? SHARPS : FLATS;
  const name = key === 0 ? 'natural' : (key > 0 && 'sharp') || 'flat';
  lines.slice(0, Math.abs(key || before)).forEach((line, index) => {
    const [there, y] = [x + (index + 0.5) * KEY_STEP, yOf(line)];
    pen.sign(name, there, y);
    pen.take(there - HALF, there + HALF, y - SPACE * 1.6, y + SPACE);
  });
};

const drawRest = (pen: Pen, sign: Sign, x: number, line: number) => {
  const y = yOf(line);
  const { base } = sign.value;
  if (base <= 1) {
    const top = base === 0 ? y - SPACE : y - HALF;
    const hangs = base === 0;
    pen.ink += `M${fixed(x - HEAD_WIDTH)} ${fixed(top)}h${HEAD_WIDTH * 2}v${HALF}h${-HEAD_WIDTH * 2}z`;
    const on = hangs ? line + 2 : line;
    if (on > TOP_LINE || on < BOTTOM_LINE) pen.stems += ruled(x - HEAD_WIDTH * 1.5, yOf(on), x + HEAD_WIDTH * 1.5, yOf(on));
    pen.take(x - HEAD_WIDTH, x + HEAD_WIDTH, top, top + HALF);
  } else if (base === 2) {
    pen.sign('quarterRest', x, y);
    pen.take(x - HEAD_WIDTH, x + HEAD_WIDTH, y - SPACE * 1.5, y + SPACE * 1.5);
  } else {
    const hooks = base - 2;
    const top = y - HALF - Math.floor((hooks - 1) / 2) * SPACE;
    const lean = -0.28;
    for (let hook = 0; hook < hooks; hook += 1) pen.sign('hook', x + hook * SPACE * lean, top + hook * SPACE);
    const foot = top + (hooks - 1) * SPACE + SPACE * 1.6;
    pen.stems += ruled(x + SPACE * 0.36, top - SPACE * 0.3, x + SPACE * 0.36 + lean * (foot - top + SPACE * 0.3), foot);
    pen.take(x - HEAD_WIDTH, x + HEAD_WIDTH, top - HALF, foot);
  }
};

interface Stem {
  sign: Sign;
  x: number;
  // The head at the end that the stem leaves from, and the one at the other end.
  near: number;
  far: number;
  up: boolean;
}

const stemOf = (sign: Sign, x: number, up: boolean): Stem => ({
  sign,
  x: x + (up ? 1 : -1) * (HEAD_WIDTH - EDGE),
  near: yOf(up ? highest(sign) : lowest(sign)),
  far: yOf(up ? lowest(sign) : highest(sign)),
  up,
});

const drawStem = (pen: Pen, stem: Stem, tip: number) => {
  const from = stem.far + (stem.up ? -1 : 1) * 1;
  pen.stems += ruled(stem.x, from, stem.x, tip);
  pen.take(stem.x - 2, stem.x + 2, Math.min(from, tip), Math.max(from, tip));
};

// reach is how far the stem has to go at least, to meet the one of a note under it.
const drawSingle = (pen: Pen, stem: Stem, reach?: number) => {
  const flags = flagsOf(stem.sign);
  const away = stem.up ? -1 : 1;
  const outside = stem.up ? stem.near < SPACE : stem.near > SPACE * 3;
  const long = (outside && flags < 2 ? SHORT_STEM : STEM) + Math.max(0, flags - 1) * FLAG_STEP;
  let tip = stem.near + away * long;
  // From far below the staff, a stem reaches its middle.
  if (stem.sign.part !== 'down') tip = stem.up ? Math.min(tip, STAFF / 2 + SPACE) : Math.max(tip, STAFF / 2 - SPACE);
  if (reach !== undefined) tip = Math.max(tip, reach);
  drawStem(pen, stem, tip);
  // The other one has the flags.
  if (reach !== undefined) return;
  for (let flag = 0; flag < flags; flag += 1) {
    pen.sign(stem.up ? 'up' : 'down', stem.x - EDGE, tip - away * flag * FLAG_STEP);
  }
  if (flags > 0) pen.take(stem.x, stem.x + SPACE, Math.min(tip, tip - away * STEM), Math.max(tip, tip - away * STEM));
};

// One beam for each flag. Where a neighbor has fewer, a short piece points to the inside.
const drawBeams = (pen: Pen, stems: Stem[]) => {
  const { up } = stems[0];
  const away = up ? -1 : 1;
  const [first, last] = [stems[0], stems[stems.length - 1]];
  const ends = [first.near * away, last.near * away];
  const inner = Math.max(...stems.slice(1, -1).map((stem) => stem.near * away), -Infinity);
  const flat = inner >= Math.max(...ends);
  const rise = flat ? 0 : Math.max(-STEEPEST, Math.min(STEEPEST, (last.near - first.near) / 2));
  const slope = rise / Math.max(1, last.x - first.x);
  const least = (stem: Stem) => BEAM_STEM + flagsOf(stem.sign) * FLAG_STEP;
  const level = Math.max(...stems.map((stem) => (stem.near - slope * (stem.x - first.x)) * away + least(stem))) * away;
  const at = (x: number) => level + slope * (x - first.x);
  const beam = (x1: number, x2: number, order: number) => {
    const inward = -away * order * FLAG_STEP;
    const [y1, y2] = [at(x1) + inward, at(x2) + inward];
    const thick = -away * BEAM;
    pen.ink += `M${fixed(x1)} ${fixed(y1)}L${fixed(x2)} ${fixed(y2)}V${fixed(y2 + thick)}L${fixed(x1)} ${fixed(y1 + thick)}z`;
  };
  stems.forEach((stem, index) => {
    drawStem(pen, stem, at(stem.x));
    const flags = flagsOf(stem.sign);
    const [before, next] = [stems[index - 1], stems[index + 1]];
    for (let order = 0; order < flags; order += 1) {
      if (next && flagsOf(next.sign) > order) beam(stem.x - EDGE, next.x + EDGE, order);
      else if (!before || flagsOf(before.sign) <= order) beam(stem.x - EDGE, stem.x + (next ? 1 : -1) * SPACE * 0.9, order);
    }
  });
  pen.take(first.x, last.x, Math.min(at(first.x), at(last.x)), Math.max(at(first.x), at(last.x)));
};

const drawTriplet = (pen: Pen, signs: Sign[], xs: number[], up: boolean) => {
  const [x1, x2] = [xs[0] - HEAD_WIDTH, xs[xs.length - 1] + HEAD_WIDTH];
  const middle = (x1 + x2) / 2;
  const y = up ? pen.above(x1, x2, 0) - 3 : pen.below(x1, x2, STAFF) + 8.5;
  pen.labels.push({ x: middle, y, text: '3', kind: 'tuplet' });
  const beamed = signs.every((sign) => sign.beam !== undefined && sign.beam === signs[0].beam);
  if (!beamed) {
    const level = y - 3;
    const tip = level + (up ? 3 : -3);
    pen.stems += `M${fixed(x1)} ${fixed(tip)}V${fixed(level)}H${fixed(middle - 4)}M${fixed(middle + 4)} ${fixed(level)}H${fixed(x2)}V${fixed(tip)}`;
  }
  pen.take(x1, x2, y - 8, y);
};

const TIE_AWAY = SPACE * 0.62;
const LINE_START = 9;

const drawTies = (pen: Pen, line: Box[], engraved: Engraved[], places: Map<Head, number>, options: Options) => {
  const tie = (x1: number, x2: number, head: Head, over: boolean) => {
    const away = over ? -1 : 1;
    const y = yOf(head.line) + away * TIE_AWAY;
    const bend = away * Math.min(SPACE, 2.5 + (x2 - x1) * 0.06);
    pen.ink += arc(x1, x2, y, bend);
    pen.take(x1, x2, Math.min(y, y + bend), Math.max(y, y + bend));
  };
  engraved.forEach(({ bar, up }, index) => {
    bar.signs.forEach((sign) => {
      sign.heads.forEach((head, order) => {
        const chord = sign.part === 'alone' && sign.heads.length > 1;
        const over = chord ? order >= sign.heads.length / 2 : (sign.part === 'alone') !== !!up.get(sign);
        const x = places.get(head)!;
        const wide = halfWidth(sign);
        if (sign.tied && index === 0 && sign.at === line[0].measure.start) {
          tie(Math.min(line[0].lead || 0, x - wide - LINE_START), x - wide, head, over);
        }
        const later = sign.tie?.heads.find((one) => one.note === head.note);
        if (!later) return;
        const there = places.get(later);
        tie(x + wide + (sign.value.dotted ? 5 : 0.5), there === undefined ? options.end - 1 : there - wide - 0.5, head, over);
      });
    });
  });
};

const DYNAMIC_ROOM = 9;
const LETTER = 4.9;
const ROW = 11;

// Words and tempos over the staff, in as many rows as they need, and dynamics under it.
const drawCues = (pen: Pen, tab: TabData, line: Box[], xAt: (tick: number) => number, options: Options) => {
  const [from, to] = [line[0].measure.start, line[line.length - 1].measure.stop];
  const inside = ({ at }: { at: number }) => at >= from && at < to;
  tab.cues.filter(inside).forEach((cue) => {
    if (!cue.dynamic) return;
    const x = xAt(cue.at);
    const y = pen.below(x - DYNAMIC_ROOM, x + DYNAMIC_ROOM, STAFF + 3) + 10;
    pen.labels.push({ x, y, text: cue.dynamic, kind: 'dynamic' });
    pen.take(x - DYNAMIC_ROOM, x + DYNAMIC_ROOM, y - 8, y + 2);
  });

  const said = [
    ...options.tempos.filter(inside).map(({ at, text }) => ({ at, text, kind: 'tempo' as const, long: 34 })),
    ...tab.cues.filter(inside).flatMap(({ at, words }) => (words ? [{ at, text: words, kind: 'words' as const, long: words.length * LETTER }] : [])),
  ].sort((one, other) => one.at - other.at);
  const rows: number[] = [];
  const placed = said.map(({ at, text, kind, long }) => {
    const box = line.find((one) => at < one.measure.stop)!;
    const start = at === box.measure.start ? box.x + (box === line[0] ? 2 : 4) : xAt(at) - HEAD_WIDTH;
    const x = Math.max(0, Math.min(start, options.end - long));
    let row = rows.findIndex((until) => until < x);
    if (row < 0) row = rows.push(0) - 1;
    rows[row] = x + long + 6;
    return { x, long, row, text, kind };
  });
  let level = 0;
  rows.forEach((_, row) => {
    const here = placed.filter((one) => one.row === row);
    level = Math.min(...here.map((one) => pen.above(one.x, one.x + one.long, -8)), level - (row ? ROW : 0)) - 4;
    here.forEach(({ x, long, text, kind }) => {
      pen.labels.push({ x, y: level, text, kind });
      pen.take(x, x + long, level - 9, level + 2);
    });
  });
};

const RING_ROOM = 32;

// "let ring" with a dashed line for as long as the accompaniment sounds on.
const drawRinging = (pen: Pen, line: Box[], engraved: Engraved[]) => {
  const runs: [number, number][] = [];
  line.forEach((box, index) => {
    if (!engraved[index].bar.rings) return;
    const [from, to] = [box.x + (box.lead || 0) + 4, box.x + box.width - 3];
    if (index > 0 && engraved[index - 1].bar.rings) runs[runs.length - 1][1] = to;
    else runs.push([from, to]);
  });
  runs.forEach(([from, to]) => {
    const y = pen.below(from, to, STAFF) + 9;
    pen.labels.push({ x: from, y, text: 'let ring', kind: 'ring' });
    if (to - from > RING_ROOM + 8) pen.dashes += `${ruled(from + RING_ROOM, y - 2.5, to, y - 2.5)}`;
    if (to - from > RING_ROOM + 8) pen.stems += `M${fixed(to)} ${fixed(y - 2.5)}v-4`;
    pen.take(from, to, y - 7, y + 1);
  });
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX'];
const BARRE_LETTER = 5;

// A barre over the notes that it holds, with a line for as long as it stays.
const drawBarres = (pen: Pen, line: Box[], xAt: (tick: number) => number, options: Options) => {
  const [from, to] = [line[0].measure.start, line[line.length - 1].measure.stop];
  options.barres
    .filter((barre) => barre.from < to && barre.to >= from)
    .forEach((barre) => {
      const begins = barre.from >= from;
      const text = begins ? `${barre.half ? '½B' : 'B'} ${ROMAN[barre.fret] || barre.fret}` : '';
      const x1 = begins ? xAt(barre.from) - HEAD_WIDTH : (line[0].lead || 0) + 2;
      const x2 = barre.to < to ? xAt(barre.to) + HEAD_WIDTH : options.end - 2;
      const label = x1 + (text ? text.length * BARRE_LETTER + 2 : 0);
      const y = pen.above(x1, Math.max(x2, label), -2) - 4;
      if (text) pen.labels.push({ x: x1, y, text, kind: 'barre' });
      if (x2 > label + 4) {
        pen.dashes += ruled(label, y - 2.5, x2, y - 2.5);
        if (barre.to < to) pen.stems += `M${fixed(x2)} ${fixed(y - 2.5)}v4`;
      }
      pen.take(x1, Math.max(x2, label), y - 7, y + 1);
    });
};

const drawSlurs = (pen: Pen, tab: TabData, line: Box[], xAt: (tick: number) => number) => {
  slursOf(tab).forEach(({ from, to }) => {
    if (from < line[0].measure.start || to >= line[line.length - 1].measure.stop) return;
    const [x1, x2] = [xAt(from), xAt(to)];
    const y = pen.above(x1, x2, STAFF) - 2;
    pen.ink += arc(x1, x2, y, -5);
    pen.take(x1, x2, y - 5, y);
  });
};

export const draw = (tab: TabData, line: Box[], engraved: Engraved[], options: Options): Drawing => {
  const pen = new Pen();
  const places = new Map<Head, number>();
  const stemX = new Map<Sign, number>();
  const { key } = engraved[0].bar;

  pen.sign('clef', SPACE * 1.75, yOf(CLEF_LINE));
  pen.labels.push({ x: SPACE * 1.75, y: STAFF + SPACE * 2.55, text: '8', kind: 'octave' });
  pen.take(0, SPACE * 3, -SPACE * 0.9, STAFF + SPACE * 2.6);
  drawKey(pen, CLEF, key);

  line.forEach((box, index) => {
    const { bar, up, moments } = engraved[index];
    const lead = box.x + (box.lead || 0);
    if (index > 0 && box.rekeyed) drawKey(pen, box.x + 5, bar.key, engraved[index - 1].bar.key);
    if (bar.meter) {
      bar.meter.forEach((number, half) =>
        pen.labels.push({ x: lead - METER / 2, y: STAFF / 2 + half * SPACE * 2 - 0.6, text: String(number), kind: 'meter' })
      );
    }

    const xs = new Map((box.marks || []).map((mark) => [mark.at, box.x + mark.x] as [number, number]));
    moments.forEach((moment) => {
      const x = xs.get(moment.at)!;
      const here = bar.signs.filter((sign) => sign.at === moment.at && !sign.full);
      here.forEach((sign) => {
        if (isRest(sign)) {
          stemX.set(sign, x);
          drawRest(pen, sign, x, restLine(sign, bar.signs));
          return;
        }
        stemX.set(sign, x + moment.shifts.get(sign)!);
        const name = sign.value.base === 0 ? 'whole' : (sign.value.base === 1 && 'half') || 'black';
        sign.heads.forEach((head) => {
          const headX = x + moment.heads.get(head)!;
          const y = yOf(head.line);
          const wide = halfWidth(sign);
          places.set(head, headX);
          pen.sign(name, headX, y, !!head.note.tune, sign.grace ? GRACE_SIZE : 1);
          pen.take(headX - wide, headX + wide, y - HALF, y + HALF);
          for (let ledger = TOP_LINE + 2; ledger <= head.line; ledger += 2) pen.stems += ruled(headX - wide - 2, yOf(ledger), headX + wide + 2, yOf(ledger));
          for (let ledger = BOTTOM_LINE - 2; ledger >= head.line; ledger -= 2) pen.stems += ruled(headX - wide - 2, yOf(ledger), headX + wide + 2, yOf(ledger));
        });
      });
      moment.accidentals.forEach(({ x: aside, line: on, alter, tune }) => {
        const y = yOf(on);
        pen.sign(ACCIDENTALS[alter], x + aside, y, tune);
        pen.take(x + aside - HALF, x + aside + HALF, y - SPACE * 1.6, y + SPACE * 1.4);
      });
      moment.fingers.forEach(({ x: aside, line: on, finger }) => {
        pen.labels.push({ x: x + aside, y: yOf(on) + 2.6, text: String(finger), kind: 'finger' });
        pen.take(x + aside - FINGER, x + aside, yOf(on) - 3, yOf(on) + 3);
      });
      moment.dots.forEach((dot) => pen.sign('dot', x + dot.x, yOf(dot.line)));
    });

    if (bar.signs[0]?.full) drawRest(pen, bar.signs[0], (lead + box.x + box.width) / 2, MIDDLE_LINE);

    const groups = new Map<number, Stem[]>();
    bar.signs.forEach((sign) => {
      if (isRest(sign) || sign.value.base === 0) return;
      if (sign.grace) {
        drawGrace(pen, sign, stemX.get(sign)!);
        return;
      }
      const stem = stemOf(sign, stemX.get(sign)!, !!up.get(sign));
      const under = bar.signs.find(
        (one) => one !== sign && one.at === sign.at && one.part === 'down' && sign.part === 'down' && !isRest(one) && lowest(one) < lowest(sign) && oneStem(one, sign)
      );
      if (sign.beam === undefined) drawSingle(pen, stem, under && yOf(highest(under)));
      else groups.set(sign.beam, [...(groups.get(sign.beam) || []), stem]);
    });
    groups.forEach((stems) => drawBeams(pen, stems));

    const threes = new Map<number, Sign[]>();
    bar.signs.forEach((sign) => {
      if (sign.triplet !== undefined) threes.set(sign.triplet, [...(threes.get(sign.triplet) || []), sign]);
    });
    const marked: Sign[][] = [];
    threes.forEach((signs) => {
      const alike = (other: Sign[]) => other.length === signs.length && other.every((sign, order) => sign.at === signs[order].at);
      if (marked.some(alike)) return;
      marked.push(signs);
      const stems = signs.find((sign) => !isRest(sign));
      drawTriplet(pen, signs, signs.map((sign) => stemX.get(sign)!), signs[0].part === 'up' || !!(stems && up.get(stems)));
    });
  });

  const xAt = (tick: number) => {
    const box = line.find((one) => tick < one.measure.stop) || line[line.length - 1];
    const mark = [...(box.marks || [])].reverse().find((one) => one.at <= tick + 0.5);
    return box.x + (mark ? mark.x : (box.lead || 0) + PAD);
  };
  drawTies(pen, line, engraved, places, options);
  drawSlurs(pen, tab, line, xAt);
  line.forEach((box, index) => {
    if (!box.measure.number) return;
    const text = String(box.measure.number);
    const x = box.x + (index > 0 ? 1.5 : 0);
    const y = pen.above(x, x + text.length * 4.6 + 1, -0.5) - 3;
    pen.labels.push({ x, y, text, kind: 'number' });
    pen.take(x, x + text.length * 4.6 + 1, y - 7, y);
  });
  drawBarres(pen, line, xAt, options);
  drawCues(pen, tab, line, xAt, options);
  drawRinging(pen, line, engraved);

  const { ink, tune, stems, dashes, labels } = pen;
  return { ink, tune, stems, dashes, labels, top: pen.above(-Infinity, Infinity, 0), bottom: pen.below(-Infinity, Infinity, STAFF) };
};
