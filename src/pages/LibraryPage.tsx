import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { composerOf, duration, gradeName, loadIndex, plain, searchText, USES } from '../library/library';
import { LibraryIndex, Piece } from '../library/types';
import { byLetter, lastName, shortName } from '../library/composers';
import { TEACHES } from '../library/stats';
import Fold from './Fold';
import UseBadge from './UseBadge';

const GRADES = [
  { id: 'to-3', label: 'Grades 1–3', from: 0, to: 3.5 },
  { id: '4-5', label: 'Grades 4–5', from: 3.5, to: 5.5 },
  { id: '6-8', label: 'Grades 6–8', from: 5.5, to: 8.5 },
  { id: 'past-8', label: 'Past Grade 8', from: 8.5, to: 99 },
];

const SORTS: { [id: string]: string } = { composer: 'Composer', easiest: 'Easiest first', shortest: 'Shortest first' };

const chip = (on: boolean) =>
  `px-3 py-1 rounded-full text-sm border ${
    on
      ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-300 dark:border-teal-300 dark:text-gray-900'
      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-teal-600'
  }`;

// The versions on a level that teach a technique, if those were asked for.
const playable = (piece: Piece, id: string | null, technique: string | null) => {
  const wanted = GRADES.find((one) => one.id === id);
  return piece.versions.filter(
    (one) =>
      one.id !== 'practice' &&
      (!wanted || (one.grade >= wanted.from && one.grade < wanted.to)) &&
      (!technique || (one.techniques?.[technique] || 0) >= TEACHES)
  );
};

// Every row has the same columns, so they line up. Narrow screens have only the first and the last.
const COLUMNS =
  'grid items-center gap-x-4 grid-cols-[minmax(0,1fr)_6rem] md:grid-cols-[minmax(0,1fr)_5.5rem_7rem_3rem_6rem] lg:grid-cols-[minmax(0,1fr)_17rem_5.5rem_7rem_3rem_6rem]';
const detail = 'hidden md:block text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap';

const LibraryPage: React.FC = () => {
  const [library, setLibrary] = useState<LibraryIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const composer = params.get('composer');
  const grade = params.get('grade');
  const use = params.get('use');
  const technique = params.get('technique');
  const era = params.get('era');
  const sort = params.get('sort') || 'composer';

  useEffect(() => {
    document.title = 'Guitar tabs · Rosettab';
    loadIndex().then(setLibrary).catch(() => setFailed(true));
  }, []);

  const change = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const found = useMemo(() => {
    if (!library) return [];
    const words = plain(search).split(/\s+/).filter(Boolean);
    const last = (piece: Piece) => lastName(composerOf(library, piece)?.name || '');
    const easiest = (piece: Piece) => Math.min(...playable(piece, grade, technique).map((version) => version.grade));
    const order: { [id: string]: (one: Piece, other: Piece) => number } = {
      composer: (one, other) => last(one).localeCompare(last(other)) || one.title.localeCompare(other.title, undefined, { numeric: true }),
      easiest: (one, other) => easiest(one) - easiest(other),
      shortest: (one, other) => one.seconds - other.seconds,
    };
    return library.pieces
      .filter((piece) => {
        const text = searchText(piece, composerOf(library, piece)?.name);
        return words.every((word) => text.includes(word)) && (!composer || piece.composer === composer) && (!use || piece.use === use) && (!era || composerOf(library, piece)?.era === era) && playable(piece, grade, technique).length > 0;
      })
      .sort(order[sort] || order.composer);
  }, [library, search, composer, grade, use, era, technique, sort]);

  if (failed) return <p className="py-16 text-center">The library couldn’t be loaded.</p>;
  if (!library) return <p className="py-16 text-center text-gray-500">Loading…</p>;

  const techniques = Object.entries(library.techniques || {})
    .map(([id, name]) => ({ id, name, count: library.pieces.filter((piece) => playable(piece, null, id).length > 0).length }))
    .filter((one) => one.count > 0)
    .sort((one, other) => other.count - one.count);

  const work = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) {
      next.set('technique', id);
      next.set('sort', 'easiest');
    } else {
      next.delete('technique');
      next.delete('sort');
    }
    setParams(next, { replace: true });
  };

  // An era that was picked leaves only its own composers.
  const people = library.composers
    .filter((one) => !era || one.era === era || one.slug === composer)
    .map((one) => ({ ...one, count: library.pieces.filter((piece) => piece.composer === one.slug).length }));
  const chosen = library.composers.find((one) => one.slug === composer);

  return (
    <div>
      <h1 className="title-face text-3xl md:text-4xl text-gray-900 dark:text-white">Tabs</h1>
      <p className="mt-2 mb-6 max-w-2xl text-gray-600 dark:text-gray-300">
        {library.pieces.length} pieces by {library.composers.length} composers, many of them in more than one version. Each tab plays, slows down and loops the part you’re working on.
      </p>

      <div className="flex flex-wrap gap-3 mb-3">
        <input
          type="search"
          value={search}
          onChange={(event) => change('search', event.target.value)}
          placeholder="Title, translation or composer"
          aria-label="Search the library"
          className="flex-1 min-w-[14rem] px-4 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
        />
        <select
          value={sort}
          onChange={(event) => change('sort', event.target.value === 'composer' ? null : event.target.value)}
          aria-label="Order"
          className="px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
        >
          {Object.entries(SORTS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {library.eras.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Kinds of music">
          {[null, ...library.eras.map((one) => one.name)].map((name) => {
            const count = name ? library.pieces.filter((piece) => composerOf(library, piece)?.era === name).length : library.pieces.length;
            return (
              <button
                key={name || 'all'}
                aria-pressed={era === name}
                onClick={() => change('era', name)}
                className={`px-4 py-2 rounded-md text-base font-medium border ${
                  era === name
                    ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-300 dark:border-teal-300 dark:text-gray-900'
                    : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 hover:border-teal-600'
                }`}
              >
                {name || 'Everything'} <span className="opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      {techniques.length > 0 && (
        <Fold id="work-on" title="What do you want to work on?" chosen={technique ? library.techniques?.[technique] : undefined}>
          <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
            Pick a technique to see the pieces that teach it, the easiest first. Each piece says how to practice it, under
            its tab.
          </p>
          <div className="flex flex-wrap gap-2">
            {techniques.map((one) => (
              <button key={one.id} aria-pressed={technique === one.id} onClick={() => work(technique === one.id ? null : one.id)} className={chip(technique === one.id)}>
                {one.name} <span className="opacity-60">{one.count}</span>
              </button>
            ))}
          </div>
        </Fold>
      )}
      <Fold id="composers" title="Composers" chosen={chosen?.name}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
          {byLetter(people).map(({ letter, composers }) => (
            <React.Fragment key={letter}>
              {composers.map((one, at) => (
                <span key={one.slug} className="inline-flex items-baseline gap-2">
                  {at === 0 && (
                    <span className="title-face text-lg w-5 text-center text-gray-500 dark:text-gray-400" aria-hidden="true">
                      {letter}
                    </span>
                  )}
                  <button title={one.name} aria-pressed={composer === one.slug} onClick={() => change('composer', composer === one.slug ? null : one.slug)} className={chip(composer === one.slug)}>
                    {shortName(one, people)} <span className="opacity-60">{one.count}</span>
                  </button>
                </span>
              ))}
            </React.Fragment>
          ))}
        </div>
      </Fold>
      <div className="flex flex-wrap gap-2 mb-2">
        {GRADES.map((one) => (
          <button key={one.id} aria-pressed={grade === one.id} onClick={() => change('grade', grade === one.id ? null : one.id)} className={chip(grade === one.id)}>
            {one.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {(Object.keys(USES) as Piece['use'][])
          .map((id) => ({ id, count: library.pieces.filter((piece) => piece.use === id).length }))
          .filter((one) => one.count > 0)
          .map(({ id, count }) => (
            <button key={id} title={USES[id].about} aria-pressed={use === id} onClick={() => change('use', use === id ? null : id)} className={chip(use === id)}>
              {USES[id].label} <span className="opacity-60">{count}</span>
            </button>
          ))}
      </div>

      {found.length === 0 ? (
        <p className="py-12 text-center text-gray-500">Nothing matches. Take a filter off to see more.</p>
      ) : (
        <ul className="rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800 list-none p-0 m-0">
          {found.map((piece) => {
            const here = playable(piece, grade, technique);
            const best = (sort !== 'easiest' && here.find((one) => one.id === 'main')) || here.reduce((one, other) => (other.grade < one.grade ? other : one));
            const query = best.id === 'main' ? '' : `?version=${best.id}`;
            const needs = Object.entries(best.techniques || {})
              .slice(0, 3)
              .map(([id]) => library.techniques?.[id])
              .filter(Boolean);
            const levels = piece.versions.filter((one) => ['easy', 'main', 'full'].includes(one.id));
            return (
              <li key={piece.slug}>
                <Link to={`/tabs/${piece.slug}${query}`} className={`${COLUMNS} px-4 md:px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-700`}>
                  <span className="min-w-0">
                    <span className="block title-face text-lg leading-snug text-gray-900 dark:text-white">{piece.title}</span>
                    <span className="block text-sm text-gray-500 dark:text-gray-400">
                      {composerOf(library, piece)?.name}
                      {piece.opus && `, ${piece.opus}`}
                      {piece.translation && <i> · {piece.translation}</i>} {piece.use !== 'any' && <UseBadge use={piece.use} />}
                    </span>
                  </span>
                  <span className="hidden lg:block text-xs text-gray-500 dark:text-gray-400">{needs.join(' · ')}</span>
                  <span className={detail}>{levels.length > 1 && `${levels.length} versions`}</span>
                  <span className={detail}>{piece.key}</span>
                  <span className={`${detail} text-right tabular-nums`}>{duration(piece.seconds)}</span>
                  <span className="text-right text-sm font-medium text-teal-800 dark:text-teal-200 whitespace-nowrap">{gradeName(best.grade)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default LibraryPage;
