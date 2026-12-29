import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MERTZ, people } from '../library/credits';
import { composerOf, loadIndex, USES } from '../library/library';
import { LibraryIndex, Piece } from '../library/types';
import License from './License';

const groupsOf = (pieces: Piece[]) => {
  const groups = new Map<string, Piece[]>();
  pieces.forEach((piece) => {
    const key = `${piece.source.id} ${piece.source.name} ${piece.source.license}`;
    groups.set(key, [...(groups.get(key) || []), piece]);
  });
  return Array.from(groups.values()).sort((one, other) => other.length - one.length);
};

const everybody = (pieces: Piece[]) => Array.from(new Set(pieces.flatMap((piece) => piece.source.editors || [])));

const CreditsPage: React.FC = () => {
  const [library, setLibrary] = useState<LibraryIndex | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadIndex().then(setLibrary).catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="py-16 text-center">The credits couldn’t be loaded.</p>;
  if (!library) return <p className="py-16 text-center text-gray-500">Loading…</p>;

  return (
    <article className="max-w-3xl mx-auto text-gray-800 dark:text-gray-200 leading-relaxed">
      <h1 className="title-face text-3xl md:text-4xl mb-4 text-gray-900 dark:text-white">Credits</h1>
      <p>
        These people turned printed music into scores that a computer can read.{' '}
        <a href={MERTZ} className="underline">
          Mertz
        </a>{' '}
        arranged those for guitar: the key, octaves and rhythms may differ, notes are left out, and fingerings are added. None of the
        people here have endorsed the arrangements.
      </p>
      {(['any', 'noncommercial', 'personal'] as const).map((use) => {
        const pieces = library.pieces.filter((piece) => piece.use === use);
        if (pieces.length === 0) return null;
        return (
          <section key={use} id={use} className="mt-8">
            <h2 className="title-face text-2xl text-gray-900 dark:text-white">
              {USES[use].label} <span className="text-gray-500 dark:text-gray-400">{pieces.length}</span>
            </h2>
            <p className="mt-1 mb-3">{USES[use].about}</p>
            {groupsOf(pieces).map((group) => {
              const { source } = group[0];
              return (
                <section key={`${source.id} ${source.name} ${source.license}`} className="border-t border-gray-200 dark:border-gray-700 py-3">
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    {source.url ? (
                      <a href={source.url} className="underline">
                        {source.name}
                      </a>
                    ) : (
                      source.name
                    )}
                  </h3>
                  {use !== 'personal' && (
                    <p className="text-sm">
                      By {people(everybody(group))}. Scores: <License name={source.license} />. Arrangements:{' '}
                      <License name={source.arrangement} />.
                    </p>
                  )}
                  <details className="mt-1">
                    <summary className="cursor-pointer text-sm">{group.length === 1 ? '1 piece' : `${group.length} pieces`}</summary>
                    <ul className="mt-2 text-sm">
                      {group.map((piece) => (
                        <li key={piece.slug} className="py-0.5">
                          <Link to={`/tabs/${piece.slug}`} className="underline">
                            {piece.title}
                          </Link>
                          , {composerOf(library, piece)?.name}
                          {piece.opus && `, ${piece.opus}`}
                          {piece.source.page && (
                            <>
                              {' · '}
                              <a href={piece.source.page} className="underline">
                                score
                              </a>
                              {everybody(group).length > 1 && source.id === 'mutopia' && ` by ${people(piece.source.editors || [])}`}
                            </>
                          )}
                          {piece.source.typed_from && (
                            <>
                              {' · '}
                              <a href={piece.source.typed_from} className="underline">
                                first typed on MuseScore
                              </a>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                </section>
              );
            })}
          </section>
        );
      })}
    </article>
  );
};

export default CreditsPage;
