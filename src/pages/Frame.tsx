import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { MERTZ } from '../library/credits';
import { loadIndex } from '../library/library';

const PAGES = [
  ['/', 'Start'],
  ['/tabs', 'Tabs'],
  ['/stats', 'Statistics'],
  ['/credits', 'Credits'],
  ['/contact', 'Contact'],
];

const control = 'px-3 py-1.5 rounded-md text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700';

// The rings around the sound hole of a classical guitar.
const Rosette = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="14.5" fill="none" stroke="var(--accent)" strokeWidth="1.2" />
    <circle cx="16" cy="16" r="11.5" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeDasharray="2 1.6" />
    <circle cx="16" cy="16" r="8.5" fill="var(--accent)" />
    {[-3.5, -1.2, 1.2, 3.5].map((x) => (
      <line key={x} x1={16 + x} x2={16 + x} y1="1" y2="31" stroke="var(--paper)" strokeWidth="0.7" />
    ))}
  </svg>
);

const prefersDark = () => {
  const saved = localStorage.getItem('theme');
  return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
};

// Tells you that some of what you see is only on this computer. A public page never has any.
const OwnSongs = () => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    loadIndex()
      .then((library) => setCount(library.pieces.filter((piece) => piece.use === 'personal').length))
      .catch(() => undefined);
  }, []);
  if (count === 0) return null;
  return (
    <p className="no-print m-0 px-4 py-2 text-sm text-center bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100">
      Development mode: {count} of these songs are from your private folder. They aren’t in a build.
    </p>
  );
};

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dark, setDark] = useState(prefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const change = () => {
    localStorage.setItem('theme', dark ? 'light' : 'dark');
    setDark(!dark);
  };

  return (
    <>
      <header className="no-print border-b border-gray-200 dark:border-gray-700" style={{ background: 'var(--paper)' }}>
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/" className="flex items-center gap-2.5 mr-auto">
            <Rosette />
            <span className="title-face text-2xl text-gray-900 dark:text-white">Rosettab</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {PAGES.map(([path, name]) => (
              <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `${control} ${isActive ? 'font-semibold text-teal-800 dark:text-teal-200' : ''}`}>
                {name}
              </NavLink>
            ))}
            <button onClick={change} className={control}>
              {dark ? 'Light' : 'Dark'}
            </button>
          </nav>
        </div>
      </header>
      <OwnSongs />
      <main className="max-w-6xl mx-auto px-4 py-8 min-h-screen">{children}</main>
      <footer className="no-print max-w-6xl mx-auto px-4 py-8 text-sm text-gray-600 dark:text-gray-400 flex flex-wrap gap-x-6 gap-y-2">
        <span>
          Arranged for guitar with{' '}
          <a href={MERTZ} className="underline">
            Mertz
          </a>
        </span>
        <Link to="/credits" className="underline">
          Who made the scores
        </Link>
        <Link to="/contact" className="underline">
          Have your work removed
        </Link>
      </footer>
    </>
  );
};

export default Frame;
