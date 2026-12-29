import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

// Puts the credit of a piece inside its MIDI and MusicXML files, so that it stays with them.

const TRACK = Buffer.from('MTrk');
const COPYRIGHT = [0x00, 0xff, 0x02];

// A number as MIDI writes lengths: seven bits to a byte, and the high bit on all but the last.
const variable = (value: number): number[] => {
  const bytes = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
};

export const creditMidi = (midi: Buffer, credit: string): Buffer => {
  const at = midi.indexOf(TRACK);
  if (at < 0) throw new Error('This MIDI file has no track');
  const text = Buffer.from(credit, 'utf8');
  const event = Buffer.concat([Buffer.from([...COPYRIGHT, ...variable(text.length)]), text]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(midi.readUInt32BE(at + 4) + event.length);
  return Buffer.concat([midi.subarray(0, at + 4), size, event, midi.subarray(at + 8)]);
};

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const DEFLATED = 8;
const DAY_ONE = 0x21;

export const unzip = (zip: Buffer): Map<string, Buffer> => {
  const files = new Map<string, Buffer>();
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = zip.readUInt32LE(end + 16);
  while (zip.readUInt32LE(at) === CENTRAL) {
    const [method, size, name, extra, note, start] = [
      zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28),
      zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42),
    ];
    const body = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
    const data = zip.subarray(body, body + size);
    files.set(zip.toString('utf8', at + 46, at + 46 + name), method === DEFLATED ? inflateRawSync(data) : Buffer.from(data));
    at += 46 + name + extra + note;
  }
  return files;
};

export const zip = (files: Map<string, Buffer>): Buffer => {
  const parts: Buffer[] = [];
  const listing: Buffer[] = [];
  let at = 0;
  files.forEach((data, name) => {
    const title = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data);
    // What a file's own header and its line in the listing share.
    const facts = Buffer.alloc(26);
    facts.writeUInt16LE(20, 0);
    facts.writeUInt16LE(DEFLATED, 4);
    facts.writeUInt16LE(DAY_ONE, 8);
    facts.writeUInt32LE(crc32(data), 10);
    facts.writeUInt32LE(packed.length, 14);
    facts.writeUInt32LE(data.length, 18);
    facts.writeUInt16LE(title.length, 22);
    const [head, line] = [Buffer.alloc(4), Buffer.alloc(6)];
    head.writeUInt32LE(LOCAL);
    line.writeUInt32LE(CENTRAL);
    line.writeUInt16LE(20, 4);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    parts.push(head, facts, title, packed);
    listing.push(line, facts, tail, title);
    at += head.length + facts.length + title.length + packed.length;
  });
  const directory = Buffer.concat(listing);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, directory, end]);
};

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const creditMusicXml = (mxl: Buffer, credit: string): Buffer => {
  const files = unzip(mxl);
  const name = [...files.keys()].find((one) => !one.startsWith('META-INF') && /\.(musicxml|xml)$/.test(one));
  if (!name) throw new Error('This MusicXML file has no score');
  const score = files.get(name)!.toString('utf8');
  const rights = `<rights>${escaped(credit)}</rights>`;
  const credited = /<rights>.*?<\/rights>/s.test(score)
    ? score.replace(/<rights>.*?<\/rights>/s, () => rights)
    : score.replace('</work>', () => `</work><identification>${rights}</identification>`);
  if (!credited.includes(rights)) throw new Error(`${name} has no place for its credit`);
  return zip(files.set(name, Buffer.from(credited, 'utf8')));
};
