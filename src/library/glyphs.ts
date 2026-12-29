// The signs of written music, drawn for this page. One unit is the gap between two lines of a staff, y goes
// down, and every path is relative, so that a sign can go anywhere in any size.

type Point = [number, number];
// x, y and how thick the pen is there.
type Dab = [number, number, number];

const round = (number: number) => Math.round(number * 1000) / 1000;

// A smooth curve through some points, as cubic pieces.
const through = (points: Point[]): string => {
  const at = (index: number) => points[Math.min(Math.max(index, 0), points.length - 1)];
  let path = '';
  for (let index = 0; index + 1 < points.length; index += 1) {
    const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const curve = [
      (to[0] - before[0]) / 6,
      (to[1] - before[1]) / 6,
      to[0] - from[0] - (after[0] - from[0]) / 6,
      to[1] - from[1] - (after[1] - from[1]) / 6,
      to[0] - from[0],
      to[1] - from[1],
    ];
    path += `c${curve.map(round).join(' ')}`;
  }
  return path;
};

const line = (points: Point[]): string =>
  points
    .slice(1)
    .map((point, index) => `l${round(point[0] - points[index][0])} ${round(point[1] - points[index][1])}`)
    .join('');

const polygon = (points: Point[]) => `m${points[0].join(' ')}${line(points)}z`;

// What a broad pen leaves behind when it goes through some points.
const pen = (dabs: Dab[]): string => {
  const side = (sign: number): Point[] =>
    dabs.map(([x, y, width], index) => {
      const before = dabs[Math.max(0, index - 1)];
      const after = dabs[Math.min(dabs.length - 1, index + 1)];
      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const long = Math.hypot(dx, dy) || 1;
      return [x - (sign * dy * width) / long / 2, y + (sign * dx * width) / long / 2];
    });
  const there = side(1);
  const back = side(-1).reverse();
  return `m${there[0].map(round).join(' ')}${through(there)}${line([there[there.length - 1], back[0]])}${through(back)}z`;
};

// An oval around a point. It leaves a hole if it goes the other way round.
const oval = (x: number, y: number, wide: number, high: number, turn = 0, hole = false): string => {
  const bend = 0.5523;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const place = (a: number, b: number): Point => [a * wide * cos - b * high * sin, a * wide * sin + b * high * cos];
  const flip = hole ? -1 : 1;
  const corners: [number, number][] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  const [startX, startY] = place(1, 0);
  let path = `m${round(x + startX)} ${round(y + startY)}`;
  corners.forEach(([a, b], index) => {
    const [c, d] = corners[(index + 1) % 4];
    const from = place(a, b * flip);
    const points = [place(a + c * bend, (b + d * bend) * flip), place(c + a * bend, (d + b * bend) * flip), place(c, d * flip)];
    path += `c${points.map((point) => `${round(point[0] - from[0])} ${round(point[1] - from[1])}`).join(' ')}`;
  });
  return `${path}z`;
};

// A sign is made of parts, which may lie over each other. All of them are measured from the same place.
const parts = (...all: string[]): string[] => all;

// Half the width of a head.
export const HEAD = 0.62;
export const WHOLE_HEAD = 0.85;

const TILT = -0.4;

export const GLYPHS = {
  black: parts(oval(0, 0, 0.66, 0.44, TILT)),
  half: parts(oval(0, 0, 0.66, 0.46, TILT), oval(0, 0, 0.56, 0.23, TILT - 0.2, true)),
  whole: parts(oval(0, 0, WHOLE_HEAD, 0.48), oval(0, 0, 0.37, 0.4, 0.9, true)),
  dot: parts(oval(0, 0, 0.19, 0.19)),
  sharp: parts(
    polygon([[-0.24, -1.28], [-0.13, -1.28], [-0.13, 1.42], [-0.24, 1.42]]),
    polygon([[0.13, -1.42], [0.24, -1.42], [0.24, 1.28], [0.13, 1.28]]),
    polygon([[-0.48, -0.36], [0.48, -0.66], [0.48, -0.32], [-0.48, -0.02]]),
    polygon([[-0.48, 0.32], [0.48, 0.02], [0.48, 0.36], [-0.48, 0.66]])
  ),
  flat: parts(
    polygon([[-0.4, -1.8], [-0.28, -1.8], [-0.28, 0.62], [-0.4, 0.72]]),
    pen([[-0.34, -0.12, 0.08], [-0.08, -0.4, 0.2], [0.22, -0.3, 0.32], [0.2, 0.02, 0.26], [-0.02, 0.38, 0.14], [-0.34, 0.66, 0.06]])
  ),
  natural: parts(
    polygon([[-0.32, -1.38], [-0.21, -1.38], [-0.21, 0.62], [-0.32, 0.66]]),
    polygon([[0.21, -0.62], [0.32, -0.66], [0.32, 1.38], [0.21, 1.38]]),
    polygon([[-0.3, -0.38], [0.3, -0.62], [0.3, -0.28], [-0.3, -0.04]]),
    polygon([[-0.3, 0.3], [0.3, 0.06], [0.3, 0.4], [-0.3, 0.64]])
  ),
  sharper: parts(
    polygon([[-0.5, -0.5], [-0.18, -0.46], [0, -0.14], [0.18, -0.46], [0.5, -0.5], [0.46, -0.18], [0.14, 0], [0.46, 0.18], [0.5, 0.5], [0.18, 0.46], [0, 0.14], [-0.18, 0.46], [-0.5, 0.5], [-0.46, 0.18], [-0.14, 0], [-0.46, -0.18]])
  ),
  // Around the G line.
  clef: parts(
    pen([
      [0.12, 0.42, 0.1], [-0.28, 0.12, 0.2], [-0.2, -0.42, 0.24], [0.3, -0.72, 0.26], [0.86, -0.36, 0.34], [0.95, 0.3, 0.32],
      [0.5, 0.88, 0.2], [-0.2, 0.96, 0.18], [-0.86, 0.58, 0.3], [-1.12, -0.12, 0.4], [-0.86, -0.98, 0.42], [-0.2, -1.82, 0.36],
      [0.36, -2.6, 0.32], [0.62, -3.4, 0.24], [0.5, -4.06, 0.16], [0.24, -4.18, 0.1], [-0.04, -3.72, 0.16], [-0.14, -3.0, 0.16],
      [-0.02, -2.2, 0.14], [0.2, -0.8, 0.13], [0.42, 0.7, 0.13], [0.54, 1.62, 0.13], [0.38, 2.2, 0.16], [-0.06, 2.5, 0.16], [-0.5, 2.26, 0.16],
    ]),
    oval(-0.4, 2.02, 0.32, 0.32)
  ),
  // Around the middle line.
  quarterRest: parts(
    pen([[-0.3, -1.45, 0.06], [0.0, -1.1, 0.2], [0.24, -0.76, 0.24], [0.08, -0.42, 0.46], [-0.16, -0.08, 0.4], [0.06, 0.28, 0.2], [0.42, 0.72, 0.06]]),
    pen([[0.4, 0.74, 0.08], [-0.02, 0.52, 0.26], [-0.36, 0.66, 0.24], [-0.3, 1.04, 0.16], [0.04, 1.42, 0.05]])
  ),
  up: parts(pen([[0, 0, 0.08], [0.12, 0.62, 0.42], [0.62, 1.2, 0.26], [0.84, 1.84, 0.16], [0.64, 2.72, 0.05]])),
  down: parts(pen([[0, 0, 0.08], [0.12, -0.62, 0.42], [0.62, -1.2, 0.26], [0.84, -1.84, 0.16], [0.64, -2.72, 0.05]])),
  hook: parts(oval(-0.28, -0.2, 0.22, 0.22), pen([[-0.36, -0.06, 0.1], [0.0, 0.0, 0.12], [0.36, -0.3, 0.07]])),
};

export type Glyph = keyof typeof GLYPHS;

const NUMBER = /-?\d*\.?\d+/g;
const sized = new Map<string, string[]>();

// A sign at a place, with a unit of that many pixels.
export const glyph = (name: Glyph, x: number, y: number, unit: number): string => {
  const known = `${name} ${unit}`;
  let paths = sized.get(known);
  if (!paths) {
    paths = GLYPHS[name].map((path) => path.replace(NUMBER, (number) => String(Math.round(Number(number) * unit * 100) / 100)));
    sized.set(known, paths);
  }
  const start = `M${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  return paths.map((path) => start + path).join('');
};
