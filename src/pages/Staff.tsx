import React from 'react';
import { Box } from '../library/layout';
import { Drawing, STAFF } from '../library/engraving';

const LINES = [0, 1, 2, 3, 4].map((line) => (line * STAFF) / 4);

const KINDS = {
  words: 'score-words',
  dynamic: 'score-dynamic',
  finger: 'score-finger-beside',
  barre: 'score-ring',
  tuplet: 'score-tuplet',
  meter: 'score-meter',
  ring: 'score-ring',
  octave: 'score-octave',
  tempo: 'score-tempo',
  number: 'score-number',
};

export const EndBar: React.FC<{ x: number; height: number; final: boolean }> = ({ x, height, final }) =>
  final ? (
    <>
      <line x1={x - 4} x2={x - 4} y1={0} y2={height} className="score-bar" />
      <line x1={x - 1} x2={x - 1} y1={0} y2={height} className="score-final" />
    </>
  ) : (
    <line x1={x} x2={x} y1={0} y2={height} className="score-bar" />
  );

// A line of written music. Its top line is at 0.
const Staff: React.FC<{ line: Box[]; drawing: Drawing; end: number; final: boolean; tune: boolean }> = ({
  line,
  drawing,
  end,
  final,
  tune,
}) => (
  <>
    {LINES.map((y) => (
      <line key={y} x1={0} x2={end} y1={y} y2={y} className="score-string" />
    ))}
    <line x1={0} x2={0} y1={0} y2={STAFF} className="score-bar" />
    {line.map((box, index) => (
      <EndBar key={box.measure.start} x={box.x + box.width} height={STAFF} final={final && index === line.length - 1} />
    ))}
    <path d={drawing.stems} className="score-thin" />
    {drawing.dashes && <path d={drawing.dashes} className="score-thin" strokeDasharray="3 3" />}
    <path d={drawing.ink} className="score-ink" />
    {drawing.tune && <path d={drawing.tune} className={tune ? 'score-ink-tune' : 'score-ink'} />}
    {drawing.labels.map(({ x, y, text, kind }) => (
      <text key={`${kind} ${x} ${y}`} x={kind === 'tempo' ? x + 8 : x} y={y} className={KINDS[kind]}>
        {text}
      </text>
    ))}
    {drawing.labels
      .filter(({ kind }) => kind === 'tempo')
      .map(({ x, y }) => (
        // A small quarter note before the number.
        <g key={x} transform={`translate(${x + 3} ${y - 1.6})`}>
          <ellipse rx={2.6} ry={1.8} transform="rotate(-23)" className="score-ink" />
          <line x1={2.3} x2={2.3} y1={-0.6} y2={-9} className="score-thin" />
        </g>
      ))}
  </>
);

export default Staff;
