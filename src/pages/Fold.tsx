import React, { useState } from 'react';

interface Props {
  // What it is remembered by in this browser.
  id: string;
  title: string;
  // What is chosen in it, to say while it is shut.
  chosen?: string;
  children: React.ReactNode;
}

const nameOf = (id: string) => `fold-${id}`;

// A part of the page that folds away, and stays as you left it.
const Fold: React.FC<Props> = ({ id, title, chosen, children }) => {
  const [open, setOpen] = useState(() => localStorage.getItem(nameOf(id)) !== 'shut');

  const change = () => {
    localStorage.setItem(nameOf(id), open ? 'shut' : 'open');
    setOpen(!open);
  };

  return (
    <section className="mb-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
      <h2 className="m-0">
        <button
          onClick={change}
          aria-expanded={open}
          aria-controls={nameOf(id)}
          className="w-full px-4 py-3 flex items-center gap-3 text-left rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
        >
          <span className="title-face text-xl text-gray-900 dark:text-white">{title}</span>
          {!open && chosen && <span className="text-sm text-teal-800 dark:text-teal-200">{chosen}</span>}
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className={`ml-auto shrink-0 text-gray-500 dark:text-gray-400 ${open ? 'rotate-180' : ''}`}>
            <path d="M2 4.5 7 9.5 12 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <div id={nameOf(id)} hidden={!open} className="px-4 pb-4">
        {children}
      </div>
    </section>
  );
};

export default Fold;
