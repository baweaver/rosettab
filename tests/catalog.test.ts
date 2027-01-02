import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { filesOf, problems, readJson, readLibrary, type SongFacts, type Sources, type Withdrawal } from '../scripts/catalog.ts';
import { creditMidi, creditMusicXml, unzip, zip } from '../scripts/files.ts';
import { creditLines, madeWith } from '../src/library/credits.ts';
import { needsCredit } from '../src/library/licenses.ts';
import { textTab, lengthName } from '../src/library/text.ts';
import { tab } from './study.ts';

const sources = readJson<Sources>('sources.json');
const temporary = () => mkdtempSync(join(tmpdir(), 'rosettab-'));

const song = (folder: string, slug: string, facts: Partial<SongFacts> = {}) => {
  mkdirSync(join(folder, slug), { recursive: true });
  const source = { id: 'mutopia', license: 'CC BY 4.0' };
  const owner = { score: ['Klaus Rettinghaus'], arrangement: ['Brandon Weaver'] };
  writeFileSync(join(folder, slug, 'song.json'), JSON.stringify({ title: slug, composer: 'johannes-brahms', owner, source, ...facts }));
  writeFileSync(join(folder, slug, 'main.json'), JSON.stringify(tab));
};

const read = (folder: string, withdrawn: Withdrawal[] = [], own?: string, from = sources) => readLibrary({ folder, sources: from, withdrawn, own });

test('finds a new song without an index', () => {
  const folder = temporary();
  song(folder, 'lullaby');
  const { pieces, composers } = read(folder);
  expect(pieces).toMatchObject([{ slug: 'lullaby', measures: 2, seconds: 12, tuning: { name: 'Standard' }, use: 'any' }]);
  expect(composers[0].name).toBe('Johannes Brahms');
});

test('says when a song and its tab are tuned differently', () => {
  const folder = temporary();
  song(folder, 'low', { tuning: { name: 'Drop D', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] } });
  expect(() => read(folder)).toThrow(/low: song.json says D2 .* but the tab is for E2/);
});

test('says what keeps a song from being public', () => {
  const folder = temporary();
  song(folder, 'mine', { source: { id: 'mutopia', license: 'all rights reserved' } });
  song(folder, 'nobody', { owner: { score: [], arrangement: [] } });
  song(folder, 'unknown', { source: { id: 'somewhere', license: 'CC0' } });
  const found = problems(read(folder), sources).join('\n');
  expect(found).toMatch(/mine: “all rights reserved” isn’t a license/);
  expect(found).toMatch(/nobody: owner.score doesn’t say/);
  expect(found).toMatch(/nobody: owner.arrangement doesn’t say/);
  expect(found).toMatch(/unknown: its source “somewhere”/);
});

test('has private songs only when it is asked for them, and never as free', () => {
  const [folder, own] = [temporary(), temporary()];
  song(folder, 'open');
  song(own, 'secret', { source: { license: 'CC0' } });
  writeFileSync(join(own, 'My Song.json'), JSON.stringify(tab));
  expect(read(folder).pieces.map((piece) => piece.slug)).toEqual(['open']);
  const both = read(folder, [], own);
  expect(both.audience).toBe('local');
  expect(both.pieces.map((piece) => [piece.slug, piece.use])).toEqual([['open', 'any'], ['secret', 'personal'], ['own-my-song', 'personal']]);
});

test('takes down a source, an owner, a site or a piece', () => {
  const folder = temporary();
  song(folder, 'one');
  song(folder, 'two', { owner: { score: ['fredipi'], arrangement: ['Brandon Weaver'] }, source: { id: 'openscore', license: 'CC0' } });
  const slugs = (withdrawn: Withdrawal[], from = sources) => read(folder, withdrawn, undefined, from).pieces.map((piece) => piece.slug);
  expect(slugs([{ owner: 'Klaus Rettinghaus', on: '' }])).toEqual(['two']);
  expect(slugs([{ piece: 'two', on: '' }])).toEqual(['one']);
  expect(slugs([{ site: 'mutopiaproject.org', on: '' }])).toEqual(['two']);
  expect(slugs([{ site: 'project.org', on: '' }])).toEqual(['one', 'two']);
  expect(slugs([], { ...sources, mutopia: { ...sources.mutopia, permission: 'withdrawn' } })).toEqual(['two']);
});

test('every song here may be public, and names the people whose license asks for it', () => {
  const library = readLibrary({ sources, withdrawn: readJson<Withdrawal[]>('withdrawn.json') });
  expect(library.pieces.length).toBeGreaterThan(0);
  expect(problems(library, sources)).toEqual([]);
  library.pieces.filter((piece) => needsCredit(piece.source.license)).forEach((piece) => {
    const credit = creditLines(piece, 'Somebody').join('\n');
    [...piece.source.owner, piece.source.license, 'https://creativecommons.org/', 'Changes:'].forEach((part) => expect(credit).toContain(part));
  });
  expect(library.pieces.flatMap(filesOf).filter((file) => file.endsWith('.pdf'))).toEqual([]);
});

test('doesn’t call guitar music an arrangement', () => {
  const folder = temporary();
  song(folder, 'elegy', { written_for_guitar: true });
  const credit = creditLines(read(folder).pieces[0], 'Somebody').join('\n');
  expect(credit).toContain('Written for guitar. Tab by Brandon Weaver');
  expect(credit).not.toMatch(/Arrange/);
});

test('puts the credit inside MIDI and MusicXML files', () => {
  const midi = Buffer.concat([Buffer.from('MThd'), Buffer.from([0, 0, 0, 6, 0, 0, 0, 1, 0, 48]), Buffer.from('MTrk'), Buffer.from([0, 0, 0, 4, 0, 0xff, 0x2f, 0])]);
  const credit = 'By Dvořák & others';
  const length = Buffer.byteLength(credit);
  const credited = creditMidi(midi, credit);
  expect(credited.readUInt32BE(18)).toBe(4 + 4 + length);
  expect(credited.toString('utf8')).toContain(credit);

  const score = Buffer.from('<score-partwise><work></work></score-partwise>');
  const once = creditMusicXml(zip(new Map([['score.musicxml', score]])), 'First');
  const twice = unzip(creditMusicXml(once, credit)).get('score.musicxml')!.toString('utf8');
  expect(twice).toContain('<rights>By Dvořák &amp; others</rights>');
  expect(twice).not.toContain('First');
});

test('writes a tab as text', () => {
  const folder = temporary();
  song(folder, 'lullaby');
  const { pieces } = read(folder);
  const text = textTab(tab, pieces[0], 'Johannes Brahms');
  expect(text).toContain('Tuning: E A D G B e (Standard)');
  expect(text).toMatch(/^e\|-+10--10---10-+\|/m);
  expect(text).toContain('Klaus Rettinghaus, Mutopia');
  expect(text).toContain('1 Q=60');
  const rows = text.split('\n').filter((line) => /^[A-Ge]\|/.test(line));
  expect(new Set(rows.map((row) => row.length)).size).toBe(1);
});

test('names lengths', () => {
  expect([4, 1.5, 1, 0.5, 1 / 3, 0.25, 0.4321].map(lengthName)).toEqual(['W', 'Q.', 'Q', 'E', 'E3', 'S', '']);
});

test('says which version of Mertz made a tab, if the tab does', () => {
  expect(madeWith('0.5.0')).toBe('Made with Mertz 0.5.0.');
  expect(madeWith('0.4.0.pre')).toBe('Made with a test version of Mertz 0.4.0.');
  expect(madeWith()).toBeUndefined();
});

test('says when a version is in another key than the main one', () => {
  const folder = temporary();
  song(folder, 'bells', { key: 'E minor' });
  writeFileSync(join(folder, 'bells', 'full.json'), JSON.stringify({ ...tab, key: tab.key - 2 }));
  const [{ versions }] = read(folder).pieces;
  expect(versions.map((version) => [version.id, version.key])).toEqual([['main', undefined], ['full', 'D minor']]);
});
