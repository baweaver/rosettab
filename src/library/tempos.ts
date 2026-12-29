import type { TabData } from './types.ts';

const NEW_TEMPO = 0.05;
const KEPT = 2;

// The tempos worth writing: the first, and those that differ and stay for two measures. A recording has
// a new one in every measure.
export const temposOf = (tab: TabData): { at: number; text: string }[] => {
  const end = tab.measures[tab.measures.length - 1].stop;
  let shown = 0;
  return tab.tempos.flatMap(([at, bpm], index) => {
    const next = tab.tempos[index + 1];
    const measure = tab.measures.find((one) => at < one.stop) || tab.measures[0];
    const long = (next ? next[0] : end) - at >= KEPT * (measure.stop - measure.start);
    if (index > 0 && (!long || Math.abs(bpm - shown) <= shown * NEW_TEMPO)) return [];
    shown = bpm;
    return [{ at: index === 0 ? 0 : at, text: `= ${Math.round(bpm)}` }];
  });
};
