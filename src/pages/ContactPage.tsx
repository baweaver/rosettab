import React from 'react';
import { Link } from 'react-router-dom';
import { CONTACT } from '../library/contact';

const LAW = 'https://www.law.cornell.edu/uscode/text/17/512';
const heading = 'title-face text-2xl mt-8 mb-2 text-gray-900 dark:text-white';

const ContactPage: React.FC = () => (
  <article className="max-w-3xl mx-auto text-gray-800 dark:text-gray-200 leading-relaxed">
    <h1 className="title-face text-3xl md:text-4xl mb-4 text-gray-900 dark:text-white">Contact and removal requests</h1>
    <p>
      If you run a site that these scores came from, or you made one of the scores, you can have any or all of the tabs made
      from your work removed. Write to <b>{CONTACT}</b> and say which ones, or just say “all of them”.
    </p>
    <p className="mt-3">
      You don’t need a reason or a formal notice, and it doesn’t matter what the license allows. The tabs come down with their
      text, MIDI and MusicXML files, and they stay out when the site is updated.
    </p>

    <h2 className={heading}>What is here</h2>
    <p>
      The music here is in the public domain in the United States, and the scores are free or under a Creative Commons license.
      The{' '}
      <Link to="/credits" className="underline">
        credits
      </Link>{' '}
      name the source and the license of every piece. Other countries have other terms, so a piece can be free here and
      protected where you live.
    </p>

    <h2 className={heading}>Something here infringes your copyright</h2>
    <p>
      Write to the same address. A notice under the{' '}
      <a href={LAW} className="underline">
        Digital Millennium Copyright Act
      </a>{' '}
      has these six parts:
    </p>
    <ol className="list-decimal pl-6 mt-3 space-y-1">
      <li>Your signature, on paper or electronic. Your typed name is enough.</li>
      <li>The work that you own, or that you act for.</li>
      <li>The address of the page that uses it.</li>
      <li>How to reach you: an email address, a phone number or a postal address.</li>
      <li>That you believe in good faith that the owner, their agent or the law doesn’t allow this use.</li>
      <li>That the notice is accurate and, under penalty of perjury, that you may act for the owner.</li>
    </ol>
    <p className="mt-3">
      The piece comes down while the claim is looked into. If the claim holds, it stays down. If the piece turns out to be free
      to use, it comes back, and you get the reason and the source.
    </p>

    <h2 className={heading}>A credit is wrong</h2>
    <p>If a name, a source or a license is wrong, write to the same address and it gets corrected.</p>
  </article>
);

export default ContactPage;
