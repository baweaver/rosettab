// Takes down everything from a source, an editor or a single piece, and keeps later imports from
// bringing it back.
//
//   npm run withdraw -- mutopia
//   npm run withdraw -- "Abel Cheung"
//   npm run withdraw -- grieg-arietta-op12-no1
//   npm run withdraw -- mutopia --dry-run
//
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isWithdrawn, readJson, readLibrary, SONGS, type Sources, type Withdrawal } from './catalog.ts';

const [wanted, trial] = process.argv.slice(2);
if (!wanted) throw new Error('Say what to take down: a source in sources.json, an editor or a piece');

const save = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
const sources = readJson<Sources>('sources.json');
const withdrawn = readJson<Withdrawal[]>('withdrawn.json');
const { pieces } = readLibrary({ sources, withdrawn });
const on = new Date().toISOString().slice(0, 10);

if (sources[wanted]) sources[wanted] = { ...sources[wanted], permission: 'withdrawn', answered_on: on };
else if (pieces.some((piece) => piece.slug === wanted)) withdrawn.push({ piece: wanted, on });
else if (pieces.some((piece) => piece.source.editors?.includes(wanted))) withdrawn.push({ editor: wanted, on });
else throw new Error(`There is no source, editor or piece called ${wanted}`);

const gone = pieces.filter((piece) => isWithdrawn(piece, sources, withdrawn));
gone.forEach((piece) => console.log(piece.slug));
if (trial === '--dry-run') {
  console.log(`${gone.length} pieces would go. Nothing has changed.`);
} else {
  gone.forEach((piece) => rmSync(join(SONGS, piece.slug), { recursive: true, force: true }));
  save('sources.json', sources);
  save('withdrawn.json', withdrawn);
  console.log(`${gone.length} pieces are gone from ${SONGS}/. Commit and push to take them off the site. The history on GitHub still has them.`);
}
