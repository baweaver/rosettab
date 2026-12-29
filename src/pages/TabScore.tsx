import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { slursOf } from '../library/slurs';
import { TabData } from '../library/types';
import { Box, boxes, lines, stems } from '../library/layout';
import { draw, Drawing, Engraved, engrave, STAFF, staffBoxes, startWidth, temposOf } from '../library/engraving';
import { barresOf, worthShowing } from '../library/leftHand';
import { notate } from '../library/notation';
import Staff, { EndBar } from './Staff';

const GAP = 11;
const TOP = 30;
const LETTERS = 17;
const STEM = 15;
const HEIGHT = TOP + 5 * GAP + LETTERS + STEM + 30;
const LEFT = 20;

export type View = 'notes' | 'tab' | 'both';

export interface Shows {
  plucking: boolean;
  fingers: boolean;
  tune: boolean;
  view: View;
}

// Where the parts of a line are.
interface Row {
  top: number;
  height: number;
  // The top line of the staff and of the tab, for those that are shown.
  staff?: number;
  tab?: number;
  // The letters for the plucking hand.
  letters: number;
  drawing?: Drawing;
}

const MARGIN = 6;
const BETWEEN = 16;
const FOOT = 14;
const FOOT_ON_PAPER = 6;

// The staff needs as much room as its highest and lowest notes take.
const rowsOf = (drawings: (Drawing | undefined)[], shows: Shows, foot: number): Row[] => {
  let top = 0;
  return drawings.map((drawing) => {
    const row: Row = { top, height: HEIGHT, tab: TOP, letters: TOP + 5 * GAP + 14 };
    if (drawing) {
      row.drawing = drawing;
      row.staff = MARGIN - drawing.top;
      const under = row.staff + Math.max(drawing.bottom, STAFF + 4);
      row.tab = shows.view === 'both' ? under + BETWEEN : undefined;
      const last = row.tab === undefined ? under : row.tab + 5 * GAP;
      row.letters = last + 13;
      row.height = last + (shows.plucking ? LETTERS : 4) + foot;
    }
    top += row.height;
    return row;
  });
};

interface LineProps {
  tab: TabData;
  line: Box[];
  room: number;
  zoom: number;
  row: Row;
  shows: Shows;
  loop: [number, number] | null;
  hard: Set<number>;
  final: boolean;
  onPick: (measure: number, extend: boolean) => void;
}

const y = (string: number) => (5 - string) * GAP;

// One line of music. It only draws again when something about it changes, not while it plays.
const Line = memo<LineProps>(({ tab, line, room, zoom, row, shows, loop, hard, final, onPick }) => {
  const end = line[line.length - 1].x + line[line.length - 1].width;
  const { height, drawing } = row;
  return (
    <svg
      width={(room + LEFT) * zoom}
      height={height * zoom}
      viewBox={`0 0 ${room + LEFT} ${height}`}
      className="score-line"
      role="img"
      aria-label={`Measures ${line[0].measure.number} to ${line[line.length - 1].measure.number}`}
    >
      <g transform={`translate(${LEFT} 0)`}>
        {line.map((box) => {
          const chosen = loop && box.measure.start >= loop[0] && box.measure.stop <= loop[1];
          return (
            <g key={box.measure.start}>
              <rect
                x={box.x}
                y={4}
                width={box.width}
                height={height - 12}
                className={`score-measure ${chosen ? 'score-chosen' : ''}`}
                onClick={(event) => onPick(box.measure.start, event.shiftKey)}
              />
              {hard.has(box.measure.number) && (
                <rect x={box.x + 3} y={height - 11} width={box.width - 6} height={2} className="score-hard">
                  <title>One of the hardest places</title>
                </rect>
              )}
            </g>
          );
        })}
        {drawing && row.staff !== undefined && (
          <g transform={`translate(0 ${row.staff})`} pointerEvents="none">
            <Staff line={line} drawing={drawing} end={end} final={final} tune={shows.tune} />
          </g>
        )}
        {drawing && row.tab !== undefined && (
          <line x1={0} x2={0} y1={row.staff} y2={row.tab + 5 * GAP} className="score-bar" />
        )}
        {row.tab !== undefined && (
          <g transform={`translate(0 ${row.tab})`}>
            {[0, 1, 2, 3, 4, 5].map((string) => (
              <line key={string} x1={0} x2={end} y1={y(string)} y2={y(string)} className="score-string" />
            ))}
            <line x1={0} x2={0} y1={0} y2={5 * GAP} className="score-bar" />
            {line.map((box, index) => (
              <Measure key={box.measure.start} tab={tab} box={box} shows={shows} bare={!!drawing} final={final && index === line.length - 1} />
            ))}
            <Slurs tab={tab} line={line} />
          </g>
        )}
        {shows.plucking && (
          <g pointerEvents="none">
            {line
              .filter((box) => box.letters)
              .flatMap((box) =>
                box.steps.map(({ step, x }) => (
                  <text key={step.at} x={box.x + x} y={row.letters} className="score-letters">
                    {step.notes.map((note) => note.pluck || '').join('')}
                  </text>
                ))
              )}
          </g>
        )}
      </g>
      {row.tab !== undefined &&
        ['T', 'A', 'B'].map((letter, index) => (
          <text key={letter} x={5} y={row.tab! + 18 + index * 14} className="score-clef">
            {letter}
          </text>
        ))}
    </svg>
  );
});

// What the left hand plays by itself after one stroke.
const Slurs: React.FC<{ tab: TabData; line: Box[] }> = ({ tab, line }) => {
  const xAt = (at: number) => {
    const box = line.find((one) => at >= one.measure.start && at < one.measure.stop);
    const step = box?.steps.find((one) => one.step.at === at);
    return box && step ? box.x + step.x : undefined;
  };
  return (
    <>
      {slursOf(tab).map(({ from, to, string, letter }) => {
        const x2 = xAt(to);
        if (x2 === undefined) return null;
        // From the line before it only comes in at the edge.
        const x1 = xAt(from) ?? Math.max(1, x2 - 16);
        const middle = (x1 + x2) / 2;
        const foot = y(string) - 5.5;
        return (
          <g key={`${string}-${from}`}>
            <path d={`M${x1} ${foot}C${x1 + 3} ${foot - 9} ${x2 - 3} ${foot - 9} ${x2} ${foot}`} className="score-slur-tab" />
            {letter && (
              <text x={middle} y={foot - 7.6} className="score-slur-letter">
                {letter}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
};

// bare leaves out what the staff over the tab already says.
const Measure: React.FC<{ tab: TabData; box: Box; shows: Shows; bare: boolean; final: boolean }> = ({
  tab,
  box,
  shows,
  bare,
  final,
}) => {
  const right = box.x + box.width;
  return (
    <g pointerEvents="none">
      {!bare && (
        <text x={box.x + 2} y={-7} className="score-number">
          {box.measure.number || ''}
        </text>
      )}
      {!bare && box.words && (
        <text x={box.x + 18} y={-14} className="score-words">
          {box.words}
        </text>
      )}
      {box.steps.map(({ step, x }) => (
        <g key={step.at}>
          {step.notes.map((note) => {
            const text = note.label || String(note.fret);
            const wide = text.length * 5.6 + 2;
            return (
              <g key={note.string}>
                <rect x={box.x + x - wide / 2} y={y(note.string) - 5} width={wide} height={10} className="score-paper" />
                <text x={box.x + x} y={y(note.string) + 3.6} className={note.tune && shows.tune ? 'score-tune' : 'score-fret'}>
                  {text}
                </text>
                {!bare && shows.fingers && !!note.finger && (
                  <text x={box.x + x - wide / 2 - 2} y={y(note.string) - 1} className="score-finger">
                    {note.finger}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      ))}
      {!bare && <Rhythm tab={tab} box={box} foot={5 * GAP + (shows.plucking ? LETTERS : 6)} />}
      <EndBar x={right} height={5 * GAP} final={final} />
    </g>
  );
};

// Stems and beams under a tab that has no staff.
const Rhythm: React.FC<{ tab: TabData; box: Box; foot: number }> = ({ tab, box, foot }) => {
  const all = stems(tab, box);
  return (
    <>
      {all.map((stem, index) => {
        if (stem.whole) return null;
        const x = box.x + stem.x;
        const next = all[index + 1];
        const before = all[index - 1];
        const joined = next && next.beat === stem.beat;
        return (
          <g key={box.steps[index].step.at}>
            <line x1={x} x2={x} y1={foot + (stem.half ? 7 : 0)} y2={foot + STEM} className="score-stem" />
            {stem.dotted && <circle cx={x + 3.5} cy={foot + 4} r={1.1} className="score-dot" />}
            {[...Array(stem.flags)].map((_, flag) => {
              const level = foot + STEM - flag * 3.4;
              if (joined && next.flags > flag) {
                return <line key={flag} x1={x - 0.4} x2={box.x + next.x + 0.4} y1={level} y2={level} className="score-beam" />;
              }
              if (before && before.beat === stem.beat && before.flags > flag) return null;
              const back = !joined && before && before.beat === stem.beat;
              return <line key={flag} x1={x} x2={x + (back ? -5 : 5)} y1={level} y2={level} className="score-beam" />;
            })}
            {stem.triplet && (!before || before.beat !== stem.beat || !before.triplet) && (
              <text x={x + 6} y={foot + STEM + 9} className="score-number">
                3
              </text>
            )}
          </g>
        );
      })}
    </>
  );
};

interface TabScoreProps {
  tab: TabData;
  tick: number;
  playing: boolean;
  zoom: number;
  shows: Shows;
  loop: [number, number] | null;
  onPick: (measure: number, extend: boolean) => void;
  // Writes how long basses and the tune last, over the barline too, and where to let ring.
  held?: boolean;
}

const TabScore: React.FC<TabScoreProps> = ({ tab, tick, playing, zoom, shows, loop, onPick, held = false }) => {
  const frame = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [outer, setOuter] = useState(900);

  useEffect(() => {
    const element = frame.current;
    if (!element) return undefined;
    const measure = () => setOuter(element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const written = shows.view !== 'tab';
  const besides = shows.fingers;
  const room = Math.max(280, outer / zoom - LEFT - 2);
  const engraved = useMemo(() => (written ? engrave(notate(tab, held), besides ? worthShowing(tab) : undefined) : null), [tab, written, held, besides]);
  const systems = useMemo(() => {
    if (!engraved) return lines(boxes(tab), room);
    const keys = new Map(tab.measures.map((measure, index) => [measure.start, engraved[index].bar.key]));
    return lines(staffBoxes(tab, engraved), room, (box) => startWidth(keys.get(box.measure.start)!));
  }, [tab, engraved, room]);
  const drawings = useMemo(() => {
    if (!engraved) return systems.map(() => undefined);
    const tempos = temposOf(tab);
    const barres = besides ? barresOf(tab) : [];
    let from = 0;
    return systems.map((line) => {
      const here: Engraved[] = engraved.slice(from, from + line.length);
      from += line.length;
      const { x, width } = line[line.length - 1];
      return draw(tab, line, here, { end: x + width, barres, tempos });
    });
  }, [tab, engraved, systems, besides]);
  const rows = useMemo(() => rowsOf(drawings, shows, held ? FOOT_ON_PAPER : FOOT), [drawings, shows, held]);
  const hard = useMemo(() => {
    const found = new Set<number>();
    tab.hardest.forEach(([first, last]) => {
      for (let number = first; number <= last; number += 1) found.add(number);
    });
    return found;
  }, [tab]);

  // The line that the music is on, and how far along.
  const at = useMemo(() => {
    const row = systems.findIndex((line) => tick < line[line.length - 1].measure.stop);
    if (row < 0) return null;
    const box = systems[row].find((one) => tick < one.measure.stop);
    if (!box) return null;
    const now = [...box.steps].reverse().find((one) => one.step.at <= tick + 0.5);
    if (!now) return { row, x: box.x + 4 };
    return { row, x: box.x + now.x };
  }, [systems, tick]);

  const row = at ? at.row : -1;
  useEffect(() => {
    if (playing && row >= 0) cursor.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [playing, row]);

  return (
    <div ref={frame} className="relative select-none overflow-hidden">
      {at && (playing || tick > 0) && (
        <div
          ref={cursor}
          className="score-cursor"
          style={{
            top: (rows[at.row].top + 16) * zoom,
            left: (at.x + LEFT - 8) * zoom,
            width: 16 * zoom,
            height: (rows[at.row].height - (written ? 30 : 34)) * zoom,
          }}
        />
      )}
      {systems.map((line, index) => (
        <Line
          key={line[0].measure.start}
          tab={tab}
          line={line}
          room={room}
          zoom={zoom}
          row={rows[index]}
          shows={shows}
          loop={loop}
          hard={hard}
          final={index === systems.length - 1}
          onPick={onPick}
        />
      ))}
    </div>
  );
};

export default TabScore;
