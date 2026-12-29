import { Guitar } from './guitar';
import { perform, Played, Timing } from './performance';
import { TabData } from './types';

// Plays a tab on a guitar that is made on the spot, so there is nothing to download.

// Seconds that are scheduled ahead, and that strings are worked out ahead.
const AHEAD = 0.3;
const PREPARED = 6;
const EVERY = 60;

// The place of a tick at the written tempo.
export const secondsAt = (tab: TabData, tick: number) => {
  let total = 0;
  tab.tempos.forEach(([at, bpm], index) => {
    const from = index === 0 ? 0 : at;
    const next = tab.tempos[index + 1];
    const to = Math.min(next ? next[0] : Infinity, tick);
    if (to > from) total += ((to - from) / tab.beat) * (60 / bpm);
  });
  return total;
};

export interface PlayerState {
  playing: boolean;
  tick: number;
}

export class Player {
  private context: AudioContext | null = null;
  private guitar: Guitar | null = null;
  private timing: Timing;
  private steps: Played[];
  private timer: number | null = null;
  private next = 0;
  private began = 0;
  private offset = 0;
  private stopAt = Infinity;
  private startAt = 0;

  rate = 1;
  loop: [number, number] | null = null;

  constructor(private tab: TabData, private onChange: (state: PlayerState) => void, freely = true) {
    ({ timing: this.timing, steps: this.steps } = perform(tab, freely));
  }

  // Whether to breathe with the phrases or to keep a steady beat.
  setFreely(freely: boolean) {
    const { playing, tick } = this;
    this.halt();
    ({ timing: this.timing, steps: this.steps } = perform(this.tab, freely));
    this.offset = this.timing.secondsAt(tick);
    if (playing) this.play(tick);
  }

  get playing() {
    return this.timer !== null;
  }

  // Where the music is now, in ticks.
  get tick() {
    if (!this.context || !this.playing) return this.timing.tickAt(this.offset);
    const passed = Math.max(0, this.context.currentTime - this.began) * this.rate;
    return this.timing.tickAt(this.offset + passed);
  }

  async play(from?: number) {
    this.halt();
    this.context = this.context || new AudioContext();
    await this.context.resume();
    this.guitar = this.guitar || new Guitar(this.context, this.tab.tuning.map((pitch) => pitch + this.tab.capo));
    const end = this.tab.measures[this.tab.measures.length - 1].stop;
    const [first, last] = this.loop || [0, end];
    let tick = from === undefined ? this.tick : from;
    if (tick < first || tick >= last - 1) tick = first;
    this.startAt = this.timing.secondsAt(first);
    this.stopAt = this.timing.secondsAt(last);
    this.offset = this.timing.secondsAt(tick);
    this.began = this.context.currentTime + 0.1;
    this.next = this.steps.findIndex((step) => step.at >= tick - 0.5);
    if (this.next < 0) this.next = this.steps.length;
    this.timer = window.setInterval(() => this.schedule(), EVERY);
    this.schedule();
  }

  pause() {
    this.offset = this.timing.secondsAt(this.tick);
    this.halt();
    this.onChange({ playing: false, tick: this.tick });
  }

  seek(tick: number) {
    if (this.playing) {
      this.play(tick);
    } else {
      this.offset = this.timing.secondsAt(tick);
      this.onChange({ playing: false, tick });
    }
  }

  setRate(rate: number) {
    const tick = this.tick;
    this.rate = rate;
    if (this.playing) this.play(tick);
  }

  close() {
    this.halt();
    this.context?.close();
    this.context = null;
    this.guitar = null;
  }

  private halt() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.guitar?.hush();
  }

  private schedule() {
    const { context, guitar, steps } = this;
    if (!context || !guitar) return;

    const upTo = context.currentTime + AHEAD;
    while (this.next < steps.length) {
      const step = steps[this.next];
      const music = this.timing.secondsAt(step.at);
      if (music >= this.stopAt - 0.001) break;
      const time = this.began + (music - this.offset) / this.rate;
      if (time > upTo) break;
      step.strikes.forEach((strike) => {
        const long = (Math.min(this.timing.secondsAt(strike.until), this.stopAt + 1) - music) / this.rate;
        guitar.strike(strike, Math.max(time + strike.shift, context.currentTime), long);
      });
      this.next += 1;
    }

    const over = this.began + (this.stopAt - this.offset) / this.rate;
    if (context.currentTime >= over) {
      if (this.loop) {
        this.play(this.loop[0]);
        return;
      }
      this.offset = this.startAt;
      this.halt();
      this.onChange({ playing: false, tick: this.timing.tickAt(this.offset) });
      return;
    }
    this.prepare();
    this.onChange({ playing: true, tick: this.tick });
  }

  // One string at a time, so that the page stays quick.
  private prepare() {
    const furthest = this.offset + (this.context!.currentTime - this.began + PREPARED) * this.rate;
    for (let index = this.next; index < this.steps.length; index += 1) {
      const step = this.steps[index];
      if (this.timing.secondsAt(step.at) > furthest) return;
      if (step.strikes.some((strike) => this.guitar!.prepare(strike.pitch))) return;
    }
  }
}
