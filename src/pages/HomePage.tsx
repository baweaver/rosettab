import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT } from '../library/contact';
import { creditLines, MERTZ } from '../library/credits';
import { composerOf, loadIndex } from '../library/library';
import { LibraryIndex } from '../library/types';
import License from './License';

const EXAMPLE = 'grieg-arietta-op12-no1';

// What the license of an arrangement lets you do. The words are ours, and the license itself is a link.
const TERMS = [
  { name: 'CC BY 4.0', share: 'Yes', earn: 'Yes', change: 'Yes', then: 'Give credit.' },
  { name: 'CC BY-SA 4.0', share: 'Yes', earn: 'Yes', change: 'Yes', then: 'Give credit. Put your own version under the same license.' },
  { name: 'CC BY-NC-SA 4.0', share: 'Yes', earn: 'No', change: 'Yes', then: 'Give credit. Put your own version under the same license.' },
  { name: 'CC BY-NC-SA 2.1 JP', share: 'Yes', earn: 'No', change: 'Yes', then: 'The same, in the Japanese version of the license.' },
];

const heading = 'title-face text-2xl mt-10 mb-2 text-gray-900 dark:text-white';
const link = 'underline text-teal-800 dark:text-teal-200';

const HomePage: React.FC = () => {
  const [library, setLibrary] = useState<LibraryIndex | null>(null);

  useEffect(() => {
    loadIndex().then(setLibrary).catch(() => undefined);
  }, []);

  const free = library?.pieces.filter((piece) => piece.use !== 'personal') || [];
  const composers = new Set(free.map((piece) => piece.composer)).size;
  const example = free.find((piece) => piece.slug === EXAMPLE);
  const count = (license: string) => free.filter((piece) => piece.source.arrangement === license).length;

  return (
    <article className="max-w-3xl mx-auto text-gray-800 dark:text-gray-200 leading-relaxed">
      <h1 className="title-face text-3xl md:text-4xl mb-4 text-gray-900 dark:text-white">Free guitar tabs</h1>
      <p>
        {library ? `There are ${free.length} pieces by ${composers} composers here` : 'The pieces here are'}, from the first
        guitar studies to songs and piano music of the 1800s, all of them for one classical guitar. Every tab plays in the browser, slows down and loops.
        You can print it, or take it with you as a text tab, MIDI or MusicXML.
      </p>
      <p className="mt-3">
        The arrangements are made with{' '}
        <a href={MERTZ} className={link}>
          Mertz
        </a>
        , a free Ruby program that turns a score into guitar tab. It decides which notes stay, picks the key and works out
        which finger goes on which fret.
      </p>
      <p className="mt-5">
        <Link to="/tabs" className="inline-block px-5 py-2.5 rounded-md font-semibold bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-gray-900">
          Browse the tabs
        </Link>
      </p>

      <h2 className={heading}>The three parts of a tab</h2>
      <p>A tab here is made of three things by different people, and each has its own terms.</p>
      <ol className="mt-3 pl-6 list-decimal space-y-2">
        <li>
          <b>The music.</b> The composer wrote it. All of it is old enough to be in the public domain in the United States, so
          nobody has to be asked. Other countries count differently.
        </li>
        <li>
          <b>The score.</b> Somebody typed the music into a computer. Some gave their work away (<License name="CC0" /> or{' '}
          <License name="public domain" />
          ), and others put it under a Creative Commons license that asks for credit.
        </li>
        <li>
          <b>The arrangement.</b> That is the tab. If the license of the score says that it has to be passed on, the tab is under
          that license. Otherwise it is <License name="CC BY 4.0" />.
        </li>
      </ol>
      <p className="mt-3">The license of the arrangement tells you what you may do with a tab. It is under every tab, next to the credits.</p>

      <h2 className={heading}>What you may do</h2>
      <p>You may play all of them, at home or for friends. For more than that, look for the license:</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-300 dark:border-gray-600">
              {['License', 'Pieces', 'Copy and share', 'Earn money with it', 'Change it', 'What it asks'].map((name) => (
                <th key={name} scope="col" className="py-2 pr-4 font-semibold align-bottom">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TERMS.filter((one) => !library || count(one.name) > 0).map((one) => (
              <tr key={one.name} className="border-b border-gray-200 dark:border-gray-700 align-top">
                <th scope="row" className="py-2 pr-4 font-medium whitespace-nowrap">
                  <License name={one.name} />
                </th>
                <td className="py-2 pr-4">{library ? count(one.name) : ''}</td>
                <td className="py-2 pr-4">{one.share}</td>
                <td className="py-2 pr-4">{one.earn}</td>
                <td className="py-2 pr-4">{one.change}</td>
                <td className="py-2">{one.then}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3">
        Earning money includes a paid concert, a recording that you sell and a book. This is a summary: the license itself is
        what counts.
      </p>

      <h2 className={heading}>How to give credit</h2>
      <p>
        Name the piece, the composer, the arranger, the score and both licenses, and say what you changed. Each tab has these
        lines ready to copy, and its text, MIDI and MusicXML files already have them inside.
      </p>
      {example && library && (
        <>
          <p className="mt-3">
            For <Link to={`/tabs/${example.slug}`} className={link}>{example.title}</Link> they are:
          </p>
          <pre className="mt-2 p-4 rounded-md text-xs whitespace-pre-wrap wrap-anywhere border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            {creditLines(example, composerOf(library, example)!.name).join('\n')}
          </pre>
        </>
      )}
      <p className="mt-3">
        The <Link to="/credits" className={link}>credits</Link> name everybody whose scores are used.
      </p>

      <h2 className={heading}>If one of the scores is yours</h2>
      <p>
        Thank you for making it. You can have any or all of the tabs made from your work removed, whatever the license allows, and so
        can the sites that the scores came from. Write to <b>{CONTACT}</b>. The <Link to="/contact" className={link}>contact page</Link> has the details.
      </p>
    </article>
  );
};

export default HomePage;
