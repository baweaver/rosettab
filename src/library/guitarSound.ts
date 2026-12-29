import { seeded } from './random';

// The sound of a nylon-string guitar, from arithmetic: no recordings are involved.
//
// A string is the sum of its overtones, and each dies away at its own speed, the high ones
// first. That is what makes a plucked note go from bright to round. The body, the open
// strings and the room are answers to a single tap, which the page applies to every note.

const TWO_PI = 2 * Math.PI;

export const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

// Overtones above this are too weak on nylon to matter.
const HIGHEST = 9000;
const SILENT = 0.0004;
const LONGEST = 7;

// A string is a little stiff, so its overtones are slightly sharp.
const STIFFNESS = 0.00003;

// How fast an overtone dies, as a share a second: from the string's ends, the air and the nylon.
export const dampingAt = (frequency: number, pitch: number) =>
  1.1 + Math.max(0, pitch - 40) * 0.028 + 0.0032 * frequency + 0.0000011 * frequency * frequency;

// A string moves up and down as well as sideways. The body takes one of these quickly and
// leaves the other to ring, so a note drops fast at first and then sings on.
const DIRECTIONS = [
  { share: 0.74, damping: 1.3, cents: 0.35 },
  { share: 0.26, damping: 0.5, cents: -0.35 },
];

export interface Pluck {
  pitch: number;
  // Where along the string the finger plucks, as a share of its length.
  place: number;
  seed: number;
}

export const pluckString = ({ pitch, place, seed }: Pluck, rate: number) => {
  const root = frequencyOf(pitch);
  const samples = new Float32Array(Math.ceil(rate * Math.min(LONGEST, Math.log(1 / SILENT) / (dampingAt(root, pitch) * 0.5))));
  const highest = Math.min(HIGHEST, rate * 0.45);

  for (let count = 1; count * root < highest; count += 1) {
    const frequency = count * root * Math.sqrt(1 + STIFFNESS * count * count);
    // An overtone that stands still where the finger plucks is missing. A fingertip is wide
    // and soft, so it can't start the very short ones.
    const strength = (Math.sin(Math.PI * count * place) / count) * Math.exp(-((frequency / 4200) ** 1.3));
    DIRECTIONS.forEach(({ share, damping, cents }) => {
      const level = strength * share;
      const loss = dampingAt(frequency, pitch) * damping;
      const long = Math.min(samples.length, Math.ceil((Math.log(Math.abs(level) / SILENT) / loss) * rate));
      if (!(long > 0)) return;
      const turn = (TWO_PI * frequency * 2 ** (cents / 1200)) / rate;
      const kept = Math.exp(-loss / rate);
      const first = 2 * kept * Math.cos(turn);
      const second = kept * kept;
      let before = level * Math.sin(-turn) / kept;
      let now = 0;
      for (let index = 0; index < long; index += 1) {
        samples[index] += now;
        const next = first * now - second * before;
        before = now;
        now = next;
      }
    });
  }

  // The skin leaving the string.
  const random = seeded(seed);
  let soft = 0;
  const touch = Math.round(rate * 0.012);
  for (let index = 0; index < touch; index += 1) {
    soft += 0.18 * (random() * 2 - 1 - soft);
    samples[index] += soft * 0.09 * Math.sin((Math.PI * index) / touch);
  }

  // Every pitch starts out equally loud, so only the player makes one louder.
  const start = Math.min(samples.length, Math.round(rate * 0.15));
  let power = 0;
  for (let index = 0; index < start; index += 1) power += samples[index] * samples[index];
  const scale = 0.16 / Math.sqrt(power / start);
  for (let index = 0; index < samples.length; index += 1) samples[index] *= scale;
  return samples;
};

const ring = (into: Float32Array, rate: number, frequency: number, damping: number, level: number, phase = 0) => {
  const turn = (TWO_PI * frequency) / rate;
  const long = Math.min(into.length, Math.ceil((Math.log(1000) / damping) * rate));
  for (let index = 0; index < long; index += 1) {
    into[index] += level * Math.exp((-damping * index) / rate) * Math.sin(turn * index + phase);
  }
};

// How strongly an answer returns one frequency.
const returned = (side: Float32Array, rate: number, frequency: number) => {
  const turn = (TWO_PI * frequency) / rate;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  let [x, y, across, along] = [1, 0, 0, 0];
  for (let index = 0; index < side.length; index += 1) {
    across += side[index] * x;
    along += side[index] * y;
    [x, y] = [x * cos - y * sin, x * sin + y * cos];
  }
  return across * across + along * along;
};

// The notes from the lowest string up to the seventeenth fret, and an octave above that.
const HEARD = Array.from({ length: 27 }, (_, index) => frequencyOf(40 + index * 2.03));

// Makes an answer neither louder nor softer than what goes in, for the notes of a guitar.
const even = (sides: Float32Array[], rate: number) => {
  let power = 0;
  sides.forEach((side) => HEARD.forEach((frequency) => (power += returned(side, rate, frequency))));
  const scale = 1 / Math.sqrt(power / sides.length / HEARD.length);
  sides.forEach((side) => side.forEach((sample, index) => (side[index] = sample * scale)));
  return sides;
};

// The air in the box, the top and the back: hertz, how fast each dies, how strong it is.
const BODY = [
  [102, 24, 0.5],
  [196, 32, 0.8],
  [238, 38, 0.55],
  [305, 45, 0.5],
  [392, 52, 0.6],
  [468, 60, 0.45],
  [570, 70, 0.45],
  [705, 85, 0.26],
  [890, 100, 0.22],
];

export const bodyAnswer = (rate: number) => {
  const random = seeded(7);
  const sides = [0, 1].map(() => new Float32Array(Math.round(rate * 0.3)));
  BODY.forEach(([frequency, damping, level]) => {
    sides.forEach((side, index) => ring(side, rate, frequency, damping, level * (index ? 0.95 : 1), index * 0.25));
  });
  // Above that, the modes are too many to name.
  for (let count = 0; count < 70; count += 1) {
    const frequency = 950 * (5200 / 950) ** random();
    sides.forEach((side) => ring(side, rate, frequency, 90 + frequency * 0.07, 0.16 * random() * (950 / frequency) ** 0.5, random() * TWO_PI));
  }
  return even(sides, rate);
};

// Strings that nobody plucks hum along with notes that share their overtones.
export const openStringsAnswer = (tuning: number[], rate: number) => {
  const sides = [0, 1].map(() => new Float32Array(Math.round(rate * 2.5)));
  tuning.forEach((pitch, string) => {
    const across = 0.3 + (0.4 * string) / Math.max(1, tuning.length - 1);
    for (let count = 1; count <= 10; count += 1) {
      const frequency = frequencyOf(pitch) * count;
      if (frequency > 2500) break;
      const damping = dampingAt(frequency, pitch) * 1.1;
      ring(sides[0], rate, frequency, damping, (1 - across) / count ** 0.6, string + count);
      ring(sides[1], rate, frequency, damping, across / count ** 0.6, string + count);
    }
  });
  return even(sides, rate);
};

const ECHOES = [0.011, 0.017, 0.023, 0.031, 0.041, 0.053];

// A small wooden hall. High sounds die sooner in it.
export const roomAnswer = (rate: number) => {
  const seconds = 1.9;
  const sides = [seeded(21), seeded(34)].map((random, index) => {
    const side = new Float32Array(Math.round(rate * seconds));
    let soft = 0;
    for (let at = Math.round(rate * 0.02); at < side.length; at += 1) {
      const time = at / rate;
      const open = 0.5 * Math.exp(-time * 2.4) + 0.05;
      soft += open * (random() * 2 - 1 - soft);
      const swell = Math.min(1, (time - 0.02) / 0.03);
      side[at] = (soft / Math.sqrt(open)) * swell * Math.exp(-time * 4.2);
    }
    ECHOES.forEach((time, order) => {
      side[Math.round(rate * time * (index ? 1.13 : 1))] += 1.6 * 0.75 ** order * (order % 2 ? -1 : 1);
    });
    return side;
  });
  return even(sides, rate);
};
