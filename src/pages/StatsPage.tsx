import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { duration, gradeName, loadIndex, mainVersion } from '../library/library';
import { Share, statsOf } from '../library/stats';
import { LibraryIndex, Piece } from '../library/types';
import { LIBRARY } from '../library/places';

const heading = 'title-face text-2xl mt-10 mb-1 text-gray-900 dark:text-white';
const about = 'mb-3 max-w-2xl text-sm text-gray-600 dark:text-gray-300';
const link = 'underline text-teal-800 dark:text-teal-200';

const HOUR = 3600;

const filtered = (key: string, value: string) => `${LIBRARY}?${new URLSearchParams({ [key]: value })}`;

// The groups that the library can be narrowed to.
const GRADES: { [id: string]: string } = { 1: 'to-3', 2: 'to-3', 3: 'to-3', 4: '4-5', 5: '4-5', 6: '6-8', 7: '6-8', 8: '6-8', 9: 'past-8' };

interface BarsProps {
  title: string;
  note?: string;
  rows: Share[];
  unit?: string;
  to?: (id: string) => string;
}

// A table whose numbers are drawn as bars too. Each row can lead to its pieces.
const Bars: React.FC<BarsProps> = ({ title, note, rows, unit = 'Pieces', to }) => {
  const longest = Math.max(...rows.map((one) => one.count), 1);
  return (
    <section>
      <h2 className={heading}>{title}</h2>
      {note && <p className={about}>{note}</p>}
      <table className="w-full text-sm border-collapse">
        <thead className="sr-only">
          <tr>
            <th scope="col">{title}</th>
            <th scope="col">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((one) => (
            <tr key={one.id}>
              <th scope="row" className="py-1 pr-3 w-36 sm:w-56 text-left font-normal text-gray-800 dark:text-gray-200">
                {to ? (
                  <Link to={to(one.id)} className="hover:underline">
                    {one.name}
                  </Link>
                ) : (
                  one.name
                )}
              </th>
              <td className="py-1">
                <span className="flex items-center gap-2">
                  <span className="h-3.5 rounded-r bg-teal-700 dark:bg-teal-400" style={{ width: `calc((100% - 3.5rem) * ${one.count / longest})`, minWidth: one.count > 0 ? 2 : 0 }} />
                  <span className="tabular-nums text-gray-600 dark:text-gray-300">{one.count.toLocaleString('en-US')}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

const FIRST = 15;

const StatsPage: React.FC = () => {
  const [library, setLibrary] = useState<LibraryIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    document.title = 'Statistics · Rosettab';
    loadIndex().then(setLibrary).catch(() => setFailed(true));
  }, []);

  const stats = useMemo(() => (library && library.pieces.length > 0 ? statsOf(library) : null), [library]);

  if (failed) return <p className="py-16 text-center">The library couldn’t be loaded.</p>;
  if (!library || !stats) return <p className="py-16 text-center text-gray-500">Loading…</p>;

  const facts: [string, string][] = [
    [stats.pieces.toLocaleString('en-US'), 'pieces'],
    [stats.composers.toLocaleString('en-US'), 'composers'],
    [stats.tabs.toLocaleString('en-US'), 'tabs, with every version'],
    [stats.measures.toLocaleString('en-US'), 'measures in the main versions'],
    [Math.round(stats.seconds / HOUR).toLocaleString('en-US'), 'hours to play each piece once'],
  ];
  const named = (piece: Piece, value: string) => (
    <>
      <Link to={`/tabs/${piece.slug}`} className={link}>
        {piece.title}
      </Link>{' '}
      by {library.composers.find((one) => one.slug === piece.composer)?.name}, {value}
    </>
  );
  const records: [string, React.ReactNode][] = [
    ['Easiest', named(stats.grade.least, gradeName(mainVersion(stats.grade.least).grade))],
    ['Hardest', named(stats.grade.most, gradeName(mainVersion(stats.grade.most).grade))],
    ['Shortest', named(stats.length.least, duration(stats.length.least.seconds))],
    ['Longest', named(stats.length.most, duration(stats.length.most.seconds))],
  ];
  const composers = all ? stats.byComposer : stats.byComposer.slice(0, FIRST);

  return (
    <article className="max-w-3xl mx-auto">
      <h1 className="title-face text-3xl md:text-4xl text-gray-900 dark:text-white">Statistics</h1>
      <p className="mt-2 text-gray-600 dark:text-gray-300">What is in the library now. The grades are those of the main versions.</p>

      <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
        {facts.map(([number, what]) => (
          <div key={what} className="flex flex-col-reverse p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            <dt className="text-sm text-gray-600 dark:text-gray-300">{what}</dt>
            <dd className="m-0 title-face text-3xl text-gray-900 dark:text-white">{number}</dd>
          </div>
        ))}
      </dl>

      {stats.unready !== undefined && (
        <>
          <h2 className={heading}>Ready to play</h2>
          <p className={about}>
            {stats.pieces - stats.unready} of the {stats.pieces} main versions ask for no more quick moves than music that was written for guitar.
            The other {stats.unready} have places where a hand has too little time.
          </p>
        </>
      )}

      <Bars title="Grades" note="About which grade of the ABRSM guitar exams each piece matches." rows={stats.grades} to={(id) => filtered('grade', GRADES[id])} />
      <Bars title="Techniques" note="Pieces in which at least a quarter of the measures need it." rows={stats.techniques} to={(id) => filtered('technique', id)} />
      <Bars title="Composers" rows={composers} to={(id) => filtered('composer', id)} />
      {stats.byComposer.length > FIRST && (
        <button onClick={() => setAll(!all)} aria-expanded={all} className={`mt-2 text-sm ${link}`}>
          {all ? `Show the first ${FIRST} only` : `Show all ${stats.byComposer.length} composers`}
        </button>
      )}
      <Bars title="Where the composers are from" rows={stats.regions} />
      {stats.eras.length > 1 && <Bars title="Eras" rows={stats.eras} to={(id) => filtered('era', id)} />}
      <Bars title="Keys" note="The key on the guitar, which can be another one than the composer’s." rows={stats.keys} />
      <Bars title="Tunings" rows={stats.tunings} />
      <Bars title="Where the scores come from" rows={stats.sources} />
      <Bars title="Licenses of the tabs" rows={stats.licenses} />

      <h2 className={heading}>Records</h2>
      <dl className="mt-2 text-gray-800 dark:text-gray-200">
        {records.map(([name, piece]) => (
          <div key={name} className="py-1.5 flex gap-4">
            <dt className="w-20 shrink-0 text-gray-600 dark:text-gray-300">{name}</dt>
            <dd className="m-0">{piece}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
};

export default StatsPage;
