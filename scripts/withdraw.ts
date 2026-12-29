// Takes down everything from a source, an editor, a website or a single piece, and keeps later imports
// from bringing it back. It can also block something before anything was taken from it.
//
//   npm run withdraw -- source mutopia
//   npm run withdraw -- editor "Abel Cheung"
//   npm run withdraw -- site musescore.com
//   npm run withdraw -- piece grieg-arietta-op12-no1
//
// Add --dry-run to only see what would go, and --undo to allow something again.
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { isWithdrawn, readJson, readLibrary, SONGS, type Sources, type Withdrawal } from './catalog.ts';

const KINDS = ['source', 'editor', 'site', 'piece'] as const;
type Kind = (typeof KINDS)[number];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean' }, undo: { type: 'boolean' }, why: { type: 'string' } },
});
const [kind, wanted] = positionals as [Kind, string];
if (!KINDS.includes(kind) || !wanted) throw new Error(`Say what to take down: ${KINDS.join(', ')}, and then which one`);

const save = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
const sources = readJson<Sources>('sources.json');
const withdrawn = readJson<Withdrawal[]>('withdrawn.json');
const { pieces } = readLibrary({ sources, withdrawn });
const on = new Date().toISOString().slice(0, 10);

const change = (): Withdrawal[] => {
  if (kind === 'source') {
    if (!sources[wanted]) throw new Error(`sources.json has no ${wanted}. It has ${Object.keys(sources).join(', ')}.`);
    sources[wanted] = { ...sources[wanted], permission: values.undo ? 'not asked' : 'withdrawn', answered_on: values.undo ? null : on };
    return withdrawn;
  }
  const others = withdrawn.filter((one) => one[kind] !== wanted);
  return values.undo ? others : [...others, { [kind]: wanted, on, ...(values.why && { why: values.why }) }];
};

const rules = change();
const gone = pieces.filter((piece) => isWithdrawn(piece, sources, rules));
gone.forEach((piece) => console.log(piece.slug));
if (values['dry-run']) {
  console.log(`${gone.length} pieces would go. Nothing has changed.`);
} else {
  gone.forEach((piece) => rmSync(join(SONGS, piece.slug), { recursive: true, force: true }));
  save('sources.json', sources);
  save('withdrawn.json', rules);
  console.log(
    values.undo
      ? `The ${kind} ${wanted} is allowed again. Import or add its songs to have them back.`
      : `${gone.length} pieces are gone from ${SONGS}/, and the ${kind} ${wanted} stays out. Commit and push to take them off the site. The history on GitHub still has them.`
  );
}
