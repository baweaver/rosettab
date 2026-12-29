import React from 'react';
import { gradeName, strainName } from '../library/library';
import { Demand, Effort, Measure } from '../library/types';
import Questions from './Questions';

interface Props {
  effort: Effort;
  demand?: Demand;
  measures: Measure[];
  onPlace: (first: number, last: number) => void;
}

const HARDEST = 10;

const Fact: React.FC<{ name: string; value: string; about: string }> = ({ name, value, about }) => (
  <div>
    <dt className="text-sm text-gray-600 dark:text-gray-300">{name}</dt>
    <dd className="m-0">
      <span className="block text-2xl font-semibold text-gray-900 dark:text-white">{value}</span>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{about}</span>
    </dd>
  </div>
);

// Every number behind the level of a piece, and how hard each measure is.
const EffortPanel: React.FC<Props> = ({ effort, demand, measures, onPlace }) => {
  const { musicality } = effort;
  const bars = measures.map((measure, index) => ({ number: measure.number, hands: effort.bars[index] || 0 }));

  return (
    <section className="no-print mt-8" aria-labelledby="effort">
      <h2 id="effort" className="title-face text-2xl text-gray-900 dark:text-white">
        How hard it is
      </h2>
      <dl className="mt-3 grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
        <Fact name="Exam grade" value={gradeName(effort.grade)} about="About which of ABRSM’s 8 guitar grades it matches. An estimate." />
        <Fact
          name="Physical effort"
          value={strainName(effort.hands)}
          about={`${effort.hands.toFixed(1)} of 10 on average: stretches, barres, jumps between chords, and speed. Half of all Grade 8 pieces are between 3.6 and 4.6.`}
        />
        <Fact name="To learn" value={`${effort.learn} notes`} about={`The tab has ${effort.notes}, and the rest of them come back. This counts the most for the grade.`} />
        <Fact name="Speed" value={`${effort.speed.toFixed(1)} plucks a second`} about="on average. A pluck is one note, or several at once." />
        <Fact name="Barres" value={`${Math.round(effort.barres * 100)}% of the plucks`} about="need one finger across several strings." />
        <Fact name="Highest fret" value={String(effort.highest)} about="From fret 12 on, the body of the guitar is in the way." />
        {demand && <Fact name="The original" value={`Level ${Math.round(demand.level)} for piano`} about="of the Royal Conservatory’s 10, and 11 is a diploma. An estimate." />}
        {musicality.score !== undefined && (
          <Fact
            name="Sounds written"
            value={`${musicality.score} of 100`}
            about={`How much it behaves like music that somebody wrote: ${musicality.form === undefined ? '' : `form ${musicality.form}, `}tune ${musicality.tune}, rhythm ${musicality.rhythm}, sound ${musicality.sound}. It can’t hear whether it is beautiful.`}
          />
        )}
      </dl>
      {musicality.questions && <Questions scores={musicality.questions} />}
      <h3 className="mt-6 font-semibold text-gray-900 dark:text-white">Measure by measure</h3>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">The physical effort of each one, from 0 to 10. Pick one to loop it.</p>
      <div className="mt-3 overflow-x-auto">
        <ol className="list-none p-0 m-0 flex items-end gap-px h-28 border-b border-gray-300 dark:border-gray-600" style={{ minWidth: bars.length * 7 }}>
          {bars.map(({ number, hands }) => (
            <li key={number} className="flex-1 h-full" style={{ minWidth: 6, maxWidth: 28 }}>
              <button
                onClick={() => onPlace(number, number)}
                title={`Measure ${number}: ${hands.toFixed(1)}`}
                aria-label={`Measure ${number}, ${hands.toFixed(1)} of 10`}
                className="group w-full h-full flex items-end p-0 border-0 bg-transparent"
              >
                <span
                  className="block w-full rounded-t-sm bg-teal-600 dark:bg-teal-400 group-hover:bg-teal-800 dark:group-hover:bg-teal-200"
                  style={{ height: `${(100 * Math.min(hands, HARDEST)) / HARDEST}%` }}
                />
              </button>
            </li>
          ))}
        </ol>
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1" style={{ minWidth: bars.length * 7, maxWidth: bars.length * 29 }}>
          <span>{bars[0]?.number}</span>
          <span>{bars[bars.length - 1]?.number}</span>
        </div>
      </div>
    </section>
  );
};

export default EffortPanel;
