import React from 'react';
import { TabData } from '../library/types';
import TabScore, { Shows, View } from './TabScore';

const STANDARD = [40, 45, 50, 55, 59, 64];
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];

// The strings that have to be tuned, such as "6 = D", counted from the highest.
export const tuningText = (tab: TabData): string => {
  const changed = tab.tuning
    .map((pitch, index) => (pitch === STANDARD[index] ? '' : `${tab.tuning.length - index} = ${NAMES[pitch % 12]}`))
    .filter(Boolean);
  const strings = changed.length > 0 ? changed.join(', ') : 'Standard tuning';
  return tab.capo > 0 ? `${strings}, capo ${tab.capo}` : strings;
};

// Smaller than on a screen, so that a page has as many systems as printed guitar music does.
const SIZE = 0.86;

interface PrintSheetProps {
  tab: TabData;
  title: string;
  composer?: string;
  credit: string[];
  view: View;
  shows: Shows;
}

// A piece for paper: only the music, black on white.
const PrintSheet: React.FC<PrintSheetProps> = ({ tab, title, composer, credit, view, shows }) => (
  <article className="score-sheet">
    <p className="no-print" style={{ padding: '8px 0', textAlign: 'right' }}>
      <button onClick={() => window.print()} style={{ textDecoration: 'underline' }}>
        Print
      </button>
    </p>
    <header style={{ marginBottom: 14 }}>
      <h1 className="title-face" style={{ fontSize: 25, textAlign: 'center' }}>
        {title}
      </h1>
      <p className="title-face" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
        <span>{tuningText(tab)}</span>
        <span>{composer}</span>
      </p>
    </header>
    <TabScore tab={tab} tick={0} playing={false} zoom={SIZE} shows={{ ...shows, view }} loop={null} onPick={() => undefined} held />
    <footer style={{ marginTop: 16, fontSize: 9, lineHeight: 1.4, breakInside: 'avoid' }}>
      {credit.map((line) => (
        <p key={line} style={{ margin: 0 }}>
          {line}
        </p>
      ))}
    </footer>
  </article>
);

export default PrintSheet;
