import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { creditLines, madeWith, MERTZ, people } from '../library/credits';
import { composerOf, duration, fileUrl, gradeName, loadIndex, loadTab, reasonFor, strainName, USES } from '../library/library';
import { textTab } from '../library/text';
import { Player, secondsAt } from '../library/player';
import { LibraryIndex, TabData } from '../library/types';
import { tuningOf } from '../library/tuning';
import EffortPanel from './EffortPanel';
import InsightsPanel from './InsightsPanel';
import License from './License';
import UseBadge from './UseBadge';
import PrintSheet from './PrintSheet';
import TabScore, { Shows, View } from './TabScore';

const SPEEDS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1];
const ZOOMS = [0.7, 0.85, 1, 1.2, 1.4, 1.7, 2];
const VIEWS: [View, string][] = [
  ['notes', 'Notes'],
  ['tab', 'Tab'],
  ['both', 'Both'],
];
const FILE_NAMES: { [kind: string]: string } = {
  mxl: 'MusicXML',
  mid: 'MIDI',
};

// How long a button says that something is copied, in milliseconds.
const COPIED = 2000;

const saved = <T,>(key: string, usual: T): T => {
  try {
    const text = localStorage.getItem(key);
    return text ? { ...usual, ...JSON.parse(text) } : usual;
  } catch (error) {
    return usual;
  }
};

const button =
  'px-3 py-1.5 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-100 hover:border-teal-600 dark:hover:border-teal-300 disabled:opacity-40';

const PiecePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [params, setParams] = useSearchParams();
  const [library, setLibrary] = useState<LibraryIndex | null>(null);
  const [tab, setTab] = useState<TabData | null>(null);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState({ playing: false, tick: 0 });
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState<[number, number] | null>(null);
  const [settings, setSettings] = useState(() =>
    saved('score', { zoom: 1, plucking: true, fingers: false, tune: true, rubato: true, view: 'tab' as View })
  );
  const [copied, setCopied] = useState('');
  const player = useRef<Player | null>(null);
  const rubato = useRef(settings.rubato);

  useEffect(() => {
    loadIndex().then(setLibrary).catch(() => setFailed(true));
  }, []);

  const piece = library?.pieces.find((one) => one.slug === id);
  const version =
    piece && (piece.versions.find((one) => one.id === params.get('version')) || piece.versions.find((one) => one.id === 'main') || piece.versions[0]);
  const path = version?.data;

  useEffect(() => {
    if (piece) document.title = `${piece.title} · Rosettab`;
  }, [piece]);

  useEffect(() => {
    if (!path) return undefined;
    let current = true;
    setTab(null);
    setLoop(null);
    setState({ playing: false, tick: 0 });
    loadTab(path)
      .then((loaded) => current && setTab(loaded))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [path]);

  useEffect(() => {
    if (!tab) return undefined;
    const made = new Player(tab, setState, rubato.current);
    player.current = made;
    return () => made.close();
  }, [tab]);

  useEffect(() => {
    if (rubato.current === settings.rubato) return;
    rubato.current = settings.rubato;
    player.current?.setFreely(settings.rubato);
  }, [settings.rubato]);

  useEffect(() => {
    player.current?.setRate(speed);
  }, [speed, tab]);

  useEffect(() => {
    localStorage.setItem('score', JSON.stringify(settings));
  }, [settings]);

  const toggle = useCallback(() => {
    if (!player.current) return;
    if (player.current.playing) player.current.pause();
    else player.current.play();
  }, []);

  const repeat = useCallback((range: [number, number]) => {
    if (player.current) player.current.loop = range;
    setLoop(range);
  }, []);

  // A click goes to a measure. While something repeats, or with shift, it stretches the loop
  // to there instead.
  const pick = useCallback(
    (start: number, extend: boolean) => {
      if (!tab || !player.current) return;
      const measure = tab.measures.find((one) => one.start === start)!;
      const inside = loop && start >= loop[0] && start < loop[1];
      if (inside || (!loop && !extend)) {
        player.current.seek(start);
        return;
      }
      const here = tab.measures.find((one) => state.tick < one.stop) || measure;
      const [first, last] = loop || [here.start, here.stop];
      repeat([Math.min(first, measure.start), Math.max(last, measure.stop)]);
    },
    [tab, loop, repeat, state.tick]
  );

  const loopHere = () => {
    const here = tab?.measures.find((one) => state.tick < one.stop);
    if (here) repeat([here.start, here.stop]);
  };

  const loopHardest = () => {
    if (!tab || tab.hardest.length === 0) return;
    const [first, last] = tab.hardest[0];
    const inside = tab.measures.filter((one) => one.number >= first && one.number <= last);
    repeat([inside[0].start, inside[inside.length - 1].stop]);
    player.current?.play(inside[0].start);
  };

  // Loops some measures by their numbers and shows them.
  const goTo = (first: number, last: number) => {
    const inside = tab?.measures.filter((one) => one.number >= first && one.number <= last) || [];
    if (inside.length === 0) return;
    repeat([inside[0].start, inside[inside.length - 1].stop]);
    player.current?.seek(inside[0].start);
    document.getElementById('score')?.scrollIntoView({ behavior: 'smooth' });
  };

  const clearLoop = useCallback(() => {
    if (player.current) player.current.loop = null;
    setLoop(null);
  }, []);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName) || event.metaKey || event.ctrlKey) return;
      if (event.code === 'Space') {
        event.preventDefault();
        toggle();
      } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && tab && player.current) {
        event.preventDefault();
        const now = tab.measures.findIndex((one) => player.current!.tick < one.stop);
        const next = Math.min(Math.max(0, now + (event.key === 'ArrowRight' ? 1 : -1)), tab.measures.length - 1);
        player.current.seek(tab.measures[next].start);
      } else if (event.key === 'Escape') {
        clearLoop();
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [tab, toggle, clearLoop]);

  const why = tab?.effort && version?.id !== 'practice' ? reasonFor(tab.effort.grade, tab.effort.hands, tab.effort.learn) : undefined;
  const total = useMemo(() => (tab ? secondsAt(tab, tab.measures[tab.measures.length - 1].stop) : 0), [tab]);

  if (failed) return <p className="py-16 text-center">This tab couldn’t be loaded.</p>;
  if (!library) return <p className="py-16 text-center text-gray-500">Loading…</p>;
  if (!piece || !version) return <p className="py-16 text-center">There is no such piece here.</p>;

  const composer = composerOf(library, piece);
  const tuning = tab ? tuningOf(tab) : piece.tuning;
  const shows: Shows = settings;
  const credit = [...creditLines(piece, composer?.name || ''), madeWith(tab?.mertz)].filter((line) => line !== undefined);

  const text = () => (tab ? textTab(tab, { ...piece, key: version.key || piece.key }, composer?.name || '', version.label) : '');

  const copy = (what: string, words: string) =>
    navigator.clipboard.writeText(words).then(() => {
      setCopied(what);
      window.setTimeout(() => setCopied(''), COPIED);
    }, () => undefined);

  const saveText = () => {
    const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${piece.slug}-${version.id}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), COPIED);
  };
  const numbers = loop && tab ? tab.measures.filter((one) => one.start >= loop[0] && one.stop <= loop[1]).map((one) => one.number) : [];

  const print = VIEWS.find(([view]) => view === params.get('print'));
  if (print) {
    if (!tab) return <p>Loading the tab…</p>;
    return <PrintSheet tab={tab} credit={credit} title={piece.title} composer={composer?.name} view={print[0]} shows={{ ...shows, fingers: params.has('fingers') }} />;
  }

  return (
    <article className="max-w-6xl mx-auto">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="title-face text-3xl md:text-4xl leading-tight text-gray-900 dark:text-white">{piece.title}</h1>
          <p className="mt-1 text-gray-600 dark:text-gray-300">
            <Link to={`/tabs?composer=${piece.composer}`} className="text-teal-700 dark:text-teal-300 hover:underline">
              {composer?.name}
            </Link>
            {piece.opus && <span> · {piece.opus}</span>}
            {piece.translation && <i> · {piece.translation}</i>} <UseBadge use={piece.use} />
            {tab?.insights && version.id !== 'practice' && (
              <button
                onClick={() => document.getElementById('insights')?.scrollIntoView({ behavior: 'smooth' })}
                className="no-print ml-2 text-sm text-teal-700 dark:text-teal-300 underline"
              >
                How to play it well
              </button>
            )}
            {tab?.effort && version.id !== 'practice' && (
              <button
                onClick={() => document.getElementById('effort')?.scrollIntoView({ behavior: 'smooth' })}
                className="no-print ml-2 text-sm text-teal-700 dark:text-teal-300 underline"
              >
                How hard it is
              </button>
            )}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {[
            ['Exam grade', gradeName(version.grade), 'About which ABRSM guitar grade it matches. Mostly how many different notes there are to learn.'],
            ['Physical effort', strainName(version.difficulty), `${version.difficulty.toFixed(1)} of 10: stretches, barres, jumps between chords, and speed.`],
            ['Key', version.key || piece.key, ''],
            ['Tuning', tuning.name, `${tuning.strings.join(' ')}, from the lowest string to the highest`],
            ['Length', duration(total || piece.seconds), ''],
          ].map(([name, value, about]) => (
            <div key={name} title={about || undefined}>
              <dt className="text-xs text-gray-500 dark:text-gray-400">{name}</dt>
              <dd className="font-medium text-gray-900 dark:text-gray-100">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {why && <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">{why}</p>}

      {piece.note && (
        <p className="mb-3 px-3 py-2 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200">
          {piece.note}
        </p>
      )}

      <div className="no-print mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Versions">
        {piece.versions.map((one) => {
          const on = one.id === version.id;
          return (
            <button
              key={one.id}
              role="tab"
              aria-selected={on}
              onClick={() => setParams(one.id === 'main' ? {} : { version: one.id })}
              className={`px-3 py-1.5 rounded-md text-sm border ${
                on
                  ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-300 dark:border-teal-300 dark:text-gray-900'
                  : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 hover:border-teal-600'
              }`}
            >
              {one.label}
              {one.id !== 'practice' && <span className={on ? 'opacity-80' : 'text-gray-500 dark:text-gray-400'}> · {gradeName(one.grade)}</span>}
            </button>
          );
        })}
      </div>

      <div id="score" className="rounded-lg border border-gray-200 dark:border-gray-700" style={{ background: 'var(--paper)' }}>
        <div
          className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-2 px-3 py-2 rounded-t-lg border-b border-gray-200 dark:border-gray-700"
          style={{ background: 'var(--paper)' }}
        >
          <button
            onClick={toggle}
            disabled={!tab}
            className="w-24 px-3 py-1.5 rounded-md text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-gray-900 disabled:opacity-40"
          >
            {state.playing ? 'Pause' : 'Play'}
          </button>
          <label className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
            Speed
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className={button}>
              {SPEEDS.map((one) => (
                <option key={one} value={one}>
                  {Math.round(one * 100)}%
                </option>
              ))}
            </select>
          </label>
          <label
            className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-200"
            title="Breathe with the phrases. Turn it off for a steady beat."
          >
            <input
              type="checkbox"
              checked={settings.rubato}
              onChange={(event) => setSettings({ ...settings, rubato: event.target.checked })}
            />
            Rubato
          </label>
          {loop ? (
            <button onClick={clearLoop} className={button} title="Stop repeating (Esc)">
              Looping m. {numbers[0]}
              {numbers.length > 1 && `–${numbers[numbers.length - 1]}`} ✕
            </button>
          ) : (
            <>
              <button onClick={loopHere} disabled={!tab} className={button}>
                Loop this measure
              </button>
              {tab && tab.hardest.length > 0 && (
                <button onClick={loopHardest} className={button}>
                  Loop the hardest part
                </button>
              )}
            </>
          )}
          <span className="flex-1" />
          <div role="radiogroup" aria-label="Notes or tab" className="flex rounded-md border border-gray-300 dark:border-gray-600 overflow-hidden">
            {VIEWS.map(([view, label]) => (
              <button
                key={view}
                role="radio"
                aria-checked={settings.view === view}
                onClick={() => setSettings({ ...settings, view })}
                className={`px-3 py-1.5 text-sm ${
                  settings.view === view
                    ? 'bg-teal-700 text-white dark:bg-teal-300 dark:text-gray-900'
                    : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 hover:text-teal-700 dark:hover:text-teal-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {([
            ['plucking', 'p i m a'],
            ['fingers', 'Fingers'],
            ['tune', 'Tune'],
          ] as ['plucking' | 'fingers' | 'tune', string][]).map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={settings[key]}
                onChange={(event) => setSettings({ ...settings, [key]: event.target.checked })}
              />
              {label}
            </label>
          ))}
          <label className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
            Size
            <select
              value={settings.zoom}
              onChange={(event) => setSettings({ ...settings, zoom: Number(event.target.value) })}
              className={button}
            >
              {ZOOMS.map((one) => (
                <option key={one} value={one}>
                  {Math.round(one * 100)}%
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="px-3 md:px-6 py-4">
          {tab ? (
            <TabScore tab={tab} tick={state.tick} playing={state.playing} zoom={settings.zoom} shows={shows} loop={loop} onPick={pick} />
          ) : (
            <p className="py-24 text-center text-gray-500">Loading the tab…</p>
          )}
        </div>
      </div>

      {tab?.insights && version.id !== 'practice' && (
        <InsightsPanel library={library} insights={tab.insights} version={version} onPlace={goTo} onPractice={piece.versions.some((one) => one.id === 'practice') ? () => setParams({ version: 'practice' }) : undefined} />
      )}

      {tab?.effort && version.id !== 'practice' && (
        <EffortPanel effort={tab.effort} demand={piece.demand} measures={tab.measures} onPlace={goTo} />
      )}

      <footer className="no-print mt-4 grid gap-4 md:grid-cols-2 text-sm text-gray-600 dark:text-gray-300">
        <div>
          <p className="mb-2">
            Pick a measure to start there. While one repeats, pick another to stretch the loop to it. Space plays and
            pauses, the arrows go from measure to measure, and Escape ends a loop.
          </p>
          <p>An orange line under a measure marks one of the hardest places.</p>
        </div>
        <div>
          <p className="mb-4 flex flex-wrap gap-2">
            <button onClick={saveText} disabled={!tab} className={button}>
              Text tab
            </button>
            <button onClick={() => copy('text', text())} disabled={!tab} className={button}>
              {copied === 'text' ? 'Copied' : 'Copy as text'}
            </button>
            {Object.entries(version.files).map(([kind, file]) => (
              <a key={kind} href={fileUrl(file)} download className={button}>
                {FILE_NAMES[kind] || kind}
              </a>
            ))}
            <Link to={`?${new URLSearchParams({ version: version.id, print: settings.view, ...(settings.fingers && { fingers: '1' }) })}`} target="_blank" className={button}>
              Print
            </Link>
          </p>
          <section aria-labelledby="credit">
            <h2 id="credit" className="font-semibold text-gray-900 dark:text-white">
              Credits and license
            </h2>
            {piece.use === 'personal' ? (
              credit.map((line) => <p key={line}>{line}</p>)
            ) : (
              <>
                <p>
                  {piece.written_for_guitar ? 'Written for guitar. Tab' : 'Arranged'} by {people(piece.source.arranger)} with{' '}
                  <a href={MERTZ} className="underline">
                    Mertz
                  </a>
                  . This tab is <License name={piece.source.arrangement} />. {USES[piece.use].about} {madeWith(tab?.mertz)}
                </p>
                <p className="mt-1">
                  From the score by {people(piece.source.owner)} (
                  <a href={piece.source.page || piece.source.url} className="underline">
                    {piece.source.name}
                  </a>
                  ), which is <License name={piece.source.license} />
                  {piece.written_for_guitar ? ', with frets and fingers added.' : ', and changed for the guitar.'}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-3">
                  <button onClick={() => copy('credit', credit.join('\n'))} className={button}>
                    {copied === 'credit' ? 'Copied' : 'Copy the credit'}
                  </button>
                  <Link to="/" className="underline">
                    How the licenses work
                  </Link>
                </p>
              </>
            )}
          </section>
        </div>
      </footer>
    </article>
  );
};

export default PiecePage;
