import React from 'react';
import { Link } from 'react-router-dom';
import { composerOf, gradeName } from '../library/library';
import { Insights, LibraryIndex, Version } from '../library/types';

interface Props {
  library: LibraryIndex;
  insights: Insights;
  version: Version;
  onPlace: (first: number, last: number) => void;
  onPractice?: () => void;
}

const CENTRAL = 0.4;

// What a player has to know for this piece. Every place is a button that loops it.
const InsightsPanel: React.FC<Props> = ({ library, insights, version, onPlace, onPractice }) => {
  const teacher = (id: string) => {
    const found = version.easier?.find((one) => one.technique === id);
    const piece = found && library.pieces.find((one) => one.slug === found.slug);
    const lesson = piece?.versions.find((one) => one.id === found?.version);
    return piece && lesson ? { piece, lesson } : null;
  };

  return (
    <section className="no-print mt-8" aria-labelledby="insights">
      <h2 id="insights" className="title-face text-2xl text-gray-900 dark:text-white">
        To play it well
      </h2>
      <div className="mt-3 grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          {insights.techniques.length === 0 && <p>Nothing here needs a special technique. Listen for an even, connected tune.</p>}
          <ul className="list-none p-0 m-0 divide-y divide-gray-200 dark:divide-gray-700">
            {insights.techniques.map((one) => {
              const easier = teacher(one.id);
              return (
                <li key={one.id} className="py-3">
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    {one.name}
                    {one.pattern && <span className="ml-2 font-normal italic text-teal-700 dark:text-teal-300">{one.pattern}</span>}
                    <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                      {one.share >= CENTRAL ? 'what this piece is about' : `${Math.max(1, Math.round(one.share * 100))}% of the measures`}
                    </span>
                  </h3>
                  <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                    {one.why} {one.practice}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    {one.places.map(([first, last]) => (
                      <button
                        key={first}
                        onClick={() => onPlace(first, last)}
                        title="Loop it"
                        className="px-2 py-0.5 rounded border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-teal-600"
                      >
                        m. {first === last ? first : `${first}–${last}`}
                      </button>
                    ))}
                    {easier && (
                      <span className="text-gray-600 dark:text-gray-300">
                        Learn it first with{' '}
                        <Link
                          to={`/tabs/${easier.piece.slug}${easier.lesson.id === 'main' ? '' : `?version=${easier.lesson.id}`}`}
                          className="text-teal-700 dark:text-teal-300 underline"
                        >
                          {easier.piece.title}
                        </Link>{' '}
                        by {composerOf(library, easier.piece)?.name.split(' ').pop()}, {gradeName(easier.lesson.grade)}
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white">What to do first</h3>
          <ol className="mt-1 pl-5 list-decimal text-sm space-y-2 text-gray-700 dark:text-gray-300">
            {insights.plan.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {onPractice && (
            <button onClick={onPractice} className="mt-2 text-sm text-teal-700 dark:text-teal-300 underline">
              Open the practice sheet
            </button>
          )}
          {insights.ideas.length > 0 && (
            <>
              <h3 className="mt-5 font-semibold text-gray-900 dark:text-white">About the music</h3>
              <ul className="mt-1 pl-5 list-disc text-sm space-y-2 text-gray-700 dark:text-gray-300">
                {insights.ideas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default InsightsPanel;
