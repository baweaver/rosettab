import { bodyAnswer, openStringsAnswer, pluckString, roomAnswer } from './guitarSound';
import { Strike } from './performance';

// A guitar in a small hall. It plays into any audio context, also one that writes to memory.

// Seconds until a string is still after the finger lifts, and after it is plucked again.
const LIFT = 0.16;
const AGAIN = 0.012;

// How much of each part is heard.
const STRING = 0.55;
const BODY = 0.62;
const HUM = 0.1;
const ROOM = 0.2;
const OVERALL = 2.7;

// A box this small gives off little below its lowest note. Hertz and decibels.
const SMALL = { below: 150, less: -5 };

// Hertz: how dull a string is under the softest touch, and how much a strong one adds.
const DULL = 750;
const BRIGHT = 6200;

const VIBRATO = { after: 0.28, speed: 5.1, cents: 5 };

// Where the finger plucks, for notes that come again, so that no two in a row are the same.
const PLACES = [0.19, 0.225];

interface Voice {
  source: AudioBufferSourceNode;
  level: GainNode;
  string: number;
  loud: number;
  stop: number;
}

export class Guitar {
  private input: GainNode;
  private output: GainNode;
  private strings = new Map<string, AudioBuffer>();
  private voices: Voice[] = [];
  private turns = new Map<number, number>();

  constructor(private context: BaseAudioContext, tuning: number[]) {
    this.input = context.createGain();
    this.output = context.createGain();
    this.output.gain.value = OVERALL;

    const wood = this.answer(bodyAnswer(context.sampleRate));
    const strings = context.createGain();
    const body = context.createGain();
    this.input.connect(strings);
    this.input.connect(wood);
    wood.connect(body);
    strings.gain.value = STRING;
    body.gain.value = BODY;

    const dry = context.createGain();
    strings.connect(dry);
    body.connect(dry);
    this.send(dry, openStringsAnswer(tuning, context.sampleRate), HUM, dry);
    dry.connect(this.output);
    this.send(dry, roomAnswer(context.sampleRate), ROOM, this.output);

    // Only for the loudest chords.
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -7;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = 0.004;
    limit.release.value = 0.2;
    const box = context.createBiquadFilter();
    box.type = 'lowshelf';
    box.frequency.value = SMALL.below;
    box.gain.value = SMALL.less;
    this.output.connect(box).connect(limit).connect(context.destination);
  }

  // Works a string out before it is needed. Says whether there was anything to do.
  prepare(pitch: number) {
    const missing = PLACES.findIndex((_, turn) => !this.strings.has(`${pitch} ${turn}`));
    if (missing < 0) return false;
    this.sound(pitch, missing);
    return true;
  }

  // Seconds are those of the context.
  strike(note: Strike, time: number, seconds: number) {
    const { context } = this;
    const turn = ((this.turns.get(note.pitch) || 0) + 1) % PLACES.length;
    this.turns.set(note.pitch, turn);
    this.damp(note.string, time);

    const source = context.createBufferSource();
    source.buffer = this.sound(note.pitch, turn);

    // A string that is plucked harder is brighter as well as louder.
    const touch = context.createBiquadFilter();
    touch.type = 'lowpass';
    touch.Q.value = -3;
    touch.frequency.value = DULL + BRIGHT * note.force ** 1.7 * (note.tune ? 1 : 0.75);

    const level = context.createGain();
    const loud = note.force ** 1.55;
    const stop = time + Math.max(0.06, seconds);
    level.gain.setValueAtTime(loud, time);
    level.gain.setValueAtTime(loud, stop);
    level.gain.setTargetAtTime(0, stop, LIFT / 4);

    const side = context.createStereoPanner ? context.createStereoPanner() : null;
    if (side) {
      side.pan.value = (note.string - 3.5) * 0.07;
      source.connect(touch).connect(level).connect(side).connect(this.input);
    } else {
      source.connect(touch).connect(level).connect(this.input);
    }

    if (note.tune && note.fret > 0 && seconds > 0.55) this.sway(source, time, stop);
    source.start(time);
    source.stop(stop + LIFT * 2);
    const voice = { source, level, string: note.string, loud, stop };
    this.voices.push(voice);
    source.onended = () => {
      this.voices = this.voices.filter((one) => one !== voice);
    };
  }

  // Everything that sounds or is about to.
  hush() {
    const now = this.context.currentTime;
    this.voices.forEach(({ source, level }) => {
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0, now, 0.02);
      try {
        source.stop(now + 0.12);
      } catch (error) {
        // It was over already.
      }
    });
    this.voices = [];
  }

  // The string can only make one note at a time.
  private damp(string: number, time: number) {
    this.voices.forEach((voice) => {
      if (voice.string !== string || voice.stop <= time - 0.001) return;
      voice.level.gain.cancelScheduledValues(time);
      voice.level.gain.setValueAtTime(voice.loud, time);
      voice.level.gain.setTargetAtTime(0, time, AGAIN / 3);
      voice.stop = time;
      voice.source.stop(time + AGAIN * 4);
    });
  }

  // The left hand rocks on a long note.
  private sway(source: AudioBufferSourceNode, time: number, stop: number) {
    const { context } = this;
    const wave = context.createOscillator();
    const depth = context.createGain();
    wave.frequency.value = VIBRATO.speed;
    depth.gain.setValueAtTime(0, time);
    depth.gain.setValueAtTime(0, time + VIBRATO.after);
    depth.gain.linearRampToValueAtTime(2 ** (VIBRATO.cents / 1200) - 1, time + VIBRATO.after + 0.35);
    wave.connect(depth).connect(source.playbackRate);
    wave.start(time + VIBRATO.after);
    wave.stop(stop + LIFT * 2);
  }

  private sound(pitch: number, turn: number) {
    const key = `${pitch} ${turn}`;
    const known = this.strings.get(key);
    if (known) return known;
    const { sampleRate } = this.context;
    const samples = pluckString({ pitch, place: PLACES[turn], seed: pitch * 2 + turn }, sampleRate);
    const buffer = this.context.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    this.strings.set(key, buffer);
    return buffer;
  }

  private send(from: AudioNode, sides: Float32Array[], amount: number, to: AudioNode) {
    const answer = this.answer(sides);
    const gain = this.context.createGain();
    gain.gain.value = amount;
    from.connect(answer);
    answer.connect(gain).connect(to === from ? this.output : to);
  }

  private answer(sides: Float32Array[]) {
    const { context } = this;
    const buffer = context.createBuffer(sides.length, sides[0].length, context.sampleRate);
    sides.forEach((side, index) => buffer.getChannelData(index).set(side));
    const node = context.createConvolver();
    node.normalize = false;
    node.buffer = buffer;
    return node;
  }
}
