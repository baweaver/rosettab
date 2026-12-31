import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import type { LibraryIndex, Piece } from '../src/library/types.ts';
import { creditLines, fullTitle } from '../src/library/credits.ts';
import { filesOf, problems, readJson, readLibrary, SONGS, type Sources, type Withdrawal } from './catalog.ts';
import { creditMidi, creditMusicXml } from './files.ts';

// How much of the hash goes into a name.
const NAME = 10;

// Songs that only you may have. Only the development server looks here.
export const ownFolder = () => process.env.ROSETTAB_PRIVATE || 'private';

const facts = () => ({
  sources: readJson<Sources>('sources.json'),
  withdrawn: readJson<Withdrawal[]>('withdrawn.json', []),
});

export const publicLibrary = (): LibraryIndex => {
  const index = readLibrary(facts());
  const wrong = problems(index, facts().sources);
  if (wrong.length) throw new Error(`These tabs can’t be public:\n${wrong.join('\n')}`);
  return index;
};

const inside = (folder: string, file: string) => {
  const path = resolve(folder, file);
  return path.startsWith(resolve(folder) + sep) && existsSync(path) && statSync(path).isFile() ? path : undefined;
};

const stamps: Record<string, (file: Buffer, credit: string) => Buffer> = { mid: creditMidi, mxl: creditMusicXml };

// A file for the site, with its credit inside if it is one to download.
const publish = (piece: Piece, composer: string, file: string, out: string) => {
  const stamp = stamps[file.split('.').pop()!];
  const target = join(out, SONGS, file);
  mkdirSync(dirname(target), { recursive: true });
  if (stamp) writeFileSync(target, stamp(readFileSync(join(SONGS, file)), creditLines(piece, composer).join('\n')));
  else copyFileSync(join(SONGS, file), target);
};

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

interface Page {
  path: string;
  title: string;
  about: string;
  // What people and search engines see without JavaScript.
  text?: string[];
}

const composerIn = (index: LibraryIndex) => (piece: Piece) => index.composers.find((one) => one.slug === piece.composer)!.name;

const pagesOf = (index: LibraryIndex): Page[] => {
  const composer = composerIn(index);
  return [
    { path: 'tabs', title: 'Guitar tabs', about: `${index.pieces.length} free guitar tabs that play, slow down and loop.` },
    { path: 'stats', title: 'Statistics', about: 'How many pieces there are by grade, technique, composer and key.' },
    { path: 'credits', title: 'Credits', about: 'Who made the scores behind these tabs, and the license of each.' },
    { path: 'contact', title: 'Contact and removal requests', about: 'How to have any or all of the tabs made from your work removed.' },
    ...index.pieces.map((piece) => ({
      path: `tabs/${piece.slug}`,
      title: `${fullTitle(piece)} (${composer(piece)})`,
      about: `Guitar tab of ${fullTitle(piece)}${piece.translation ? ` (${piece.translation})` : ''} by ${composer(piece)}, ${piece.source.arrangement}.`,
      text: creditLines(piece, composer(piece)),
    })),
  ];
};

// A page of its own for every address, so that a link to a piece works on any server.
const pageHtml = (home: string, page: Page) =>
  home
    .replace(/<title>.*?<\/title>/, () => `<title>${escaped(page.title)} · Rosettab</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, start) => `${start}${escaped(page.about)}`)
    .replace('</noscript>', () => `${(page.text || []).map((line) => `<p>${escaped(line)}</p>`).join('')}</noscript>`);

const library = (): Plugin => {
  let config: ResolvedConfig;
  let index: LibraryIndex;
  let build = '';
  return {
    name: 'rosettab-library',
    // The code of a build knows the name of its own index.
    config(_, { command }) {
      if (command !== 'build') return undefined;
      index = publicLibrary();
      build = createHash('sha256').update(JSON.stringify(index)).digest('hex').slice(0, NAME);
      return { define: { 'import.meta.env.VITE_BUILD': JSON.stringify(build) } };
    },
    configResolved(resolved) {
      config = resolved;
    },

    // In development your own songs come after the public ones.
    configureServer(server) {
      const root = `${config.base}${SONGS}/`;
      server.middlewares.use((request, response, next) => {
        const address = decodeURIComponent((request.url || '').split('?')[0]);
        if (!address.startsWith(root)) return next();
        const file = address.slice(root.length);
        if (file === 'index.json') {
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          return response.end(JSON.stringify(readLibrary({ ...facts(), own: ownFolder() })));
        }
        const found = inside(SONGS, file) || inside(ownFolder(), file);
        if (!found) {
          response.statusCode = 404;
          return response.end('Not here');
        }
        return response.end(readFileSync(found));
      });
    },

    // A build only reads songs/.
    closeBundle() {
      if (config.command !== 'build' || process.env.VITEST) return;
      const out = resolve(config.root, config.build.outDir);
      index.pieces.forEach((piece) => filesOf(piece).forEach((file) => publish(piece, composerIn(index)(piece), file, out)));
      // The plain name is for other programs.
      ['index.json', `index.${build}.json`].forEach((name) => writeFileSync(join(out, SONGS, name), JSON.stringify(index)));

      const home = readFileSync(join(out, 'index.html'), 'utf8');
      pagesOf(index).forEach((page) => {
        const path = join(out, page.path, 'index.html');
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, pageHtml(home, page));
      });
      writeFileSync(join(out, '404.html'), home);
      // GitHub Pages would leave out files whose names start with an underscore.
      writeFileSync(join(out, '.nojekyll'), '');

      const waiting = Object.entries(facts().sources).filter(([id, one]) => one.permission !== 'granted' && index.pieces.some((piece) => piece.source.id === id)).map(([id]) => id);
      config.logger.info(`${index.pieces.length} pieces, none of them private.`);
      if (waiting.length) config.logger.info(`Sources that haven’t said yes: ${waiting.join(', ')}`);
    },
  };
};

export default library;
