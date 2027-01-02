// The notes that a piece can be at home on. Each has one sharp more in its signature, or one flat less, than the last.
const FIFTHS = ['Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#'];

// What a key is called when the signature has so many sharps more, or flats less if it's below zero.
export const keyMoved = (key: string, sharps: number): string => {
  const [home, ...mode] = key.split(' ');
  const place = FIFTHS.indexOf(home);
  if (place < 0) return key;
  const moved = (((place + sharps) % FIFTHS.length) + FIFTHS.length) % FIFTHS.length;
  return [FIFTHS[moved], ...mode].join(' ');
};
