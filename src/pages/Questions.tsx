import React from 'react';
import questions from '../library/questions.json';

interface Question {
  name: string;
  by: string;
  url?: string;
}

interface Props {
  // By question, those that count most first.
  scores: Record<string, number>;
}

const KNOWN: Record<string, Question> = questions;

// What each question of the score for sounding written gave, and who came up with it.
const Questions: React.FC<Props> = ({ scores }) => (
  <details className="mt-4">
    <summary className="cursor-pointer text-sm font-semibold text-gray-900 dark:text-white">How written it sounds, question by question</summary>
    <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
      Half of all written pieces get 100 for each. The questions that count most come first.
    </p>
    <ul className="list-none p-0 mt-2 grid gap-x-8 gap-y-2 grid-cols-1 md:grid-cols-2">
      {Object.entries(scores)
        .filter(([key]) => KNOWN[key])
        .map(([key, score]) => {
          const { name, by, url } = KNOWN[key];
          return (
            <li key={key} className="text-sm">
              <span className="flex justify-between gap-3 text-gray-900 dark:text-white">
                <span>{name}</span>
                <span>{score}</span>
              </span>
              <span className="block h-1.5 mt-1 rounded bg-gray-200 dark:bg-gray-700" aria-hidden="true">
                <span className="block h-1.5 rounded bg-blue-600 dark:bg-blue-400" style={{ width: `${score}%` }} />
              </span>
              <span className="block mt-1 text-xs text-gray-500 dark:text-gray-400">{url ? <a href={url}>{by}</a> : by}</span>
            </li>
          );
        })}
    </ul>
  </details>
);

export default Questions;
