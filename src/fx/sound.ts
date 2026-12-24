import { settings } from '../settings.ts';
import type { Element } from '../core/types.ts';

let ctx: AudioContext | undefined, sea: GainNode | undefined, noiseBuffer: AudioBuffer | undefined;

function audio(): AudioContext | undefined {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return undefined; }
}
function noise(c: AudioContext) {
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = c.createBufferSource();
  n.buffer = noiseBuffer; n.loop = true;
  return n;
}

export function tone(from: number, length = 0.13, to = from, volume = 0.07, type: OscillatorType = 'triangle', delay = 0) {
  const c = settings.sound && audio();
  if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
  o.type = type;
  o.connect(g).connect(c.destination);
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume * settings.sound / 3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.start(t); o.stop(t + length);
}
function burst(freq: number, length: number, volume: number, type: BiquadFilterType = 'lowpass') {
  const c = settings.sound && audio();
  if (!c) return;
  const n = noise(c), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), t + length);
  g.gain.setValueAtTime(volume * settings.sound / 3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  n.connect(f).connect(g).connect(c.destination);
  n.start(t, Math.random() * 3); n.stop(t + length);
}

const cast: Record<Element, () => void> = {
  0: () => { burst(900, 0.3, 0.1); tone(300, 0.25, 620); },
  1: () => { burst(1600, 0.32, 0.1); tone(220, 0.2, 440, 0.05, 'sawtooth'); },
  2: () => { tone(1320, 0.22, 1760, 0.05); tone(1980, 0.2, 2200, 0.03, 'sine', 0.05); },
  3: () => { burst(5000, 0.12, 0.09, 'highpass'); tone(900, 0.13, 240, 0.05, 'square'); },
  4: () => { burst(2600, 0.34, 0.09, 'bandpass'); tone(520, 0.24, 1040, 0.04); },
  5: () => { burst(300, 0.32, 0.2); tone(150, 0.22, 80, 0.1); },
};
export const sfx = {
  move: () => tone(620, 0.04, 660, 0.018),
  pick: () => tone(490, 0.09, 700),
  deny: () => tone(180, 0.12, 140, 0.05),
  keep: () => tone(560, 0.12, 840, 0.05),
  cast: (m: Element) => cast[m](),
  hit: (n: number) => { const p = Math.min(1, n / 30); tone(200 - 60 * p, 0.2 + 0.1 * p, 36, 0.16 + 0.12 * p); burst(700 + 900 * p, 0.12 + 0.14 * p, 0.1 + 0.14 * p); },
  block: () => { tone(700, 0.1, 520, 0.07, 'square'); tone(1400, 0.16, 1100, 0.04); },
  react: (m: Element) => { const f = 330 * 2 ** (m / 6); tone(f, 0.3, f * 1.5, 0.05); tone(f * 1.5, 0.36, f * 2, 0.04, 'sine', 0.06); },
  freeze: () => tone(960, 0.45, 400),
  toll: () => { tone(220, 1.1, 214, 0.1, 'sine'); tone(554, 0.8, 548, 0.04, 'sine'); },
  win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, f, 0.06, 'triangle', i * 0.11)),
  lose: () => tone(220, 0.9, 50, 0.1),
};

/** A slow filtered-noise tide under everything. Starts on the first key press or click. */
export function ambience() {
  const c = audio();
  if (!c) return;
  if (!sea) {
    const n = noise(c), f = c.createBiquadFilter(), swell = c.createOscillator(), depth = c.createGain();
    sea = c.createGain(); sea.gain.value = 0;
    f.type = 'lowpass'; f.frequency.value = 420;
    swell.frequency.value = 0.09; depth.gain.value = 260;
    swell.connect(depth).connect(f.frequency); swell.start();
    n.connect(f).connect(sea).connect(c.destination); n.start();
  }
  sea.gain.setTargetAtTime(settings.sea * 0.012, c.currentTime, 0.6);
}
