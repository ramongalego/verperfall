// Plays the files in public/sound: one piece of music, the sea, and any number of short sounds.
// Browsers stay silent until the first click or key, so everything starts there.
import { EFFECTS, ELEMENT_KEYS, TIMING } from '../art/settings.ts';
import type { Element } from '../core/types.ts';
import { settings } from '../settings.ts';
import { IN_STEP, LOOPS, SOUNDS, SWINGS, type Sound, type Track } from './score.ts';

interface Mixer { ctx: AudioContext; music: GainNode; dip: GainNode; sea: GainNode; sound: GainNode }
interface Playing { track: Track; source: AudioBufferSourceNode; out: GainNode; began: number }

let mixer: Mixer | undefined, broken = false;
const buffers = new Map<string, Promise<AudioBuffer | null>>(), files = new Map<string, Promise<ArrayBuffer>>(), lastPlayed = new Map<Sound, number>();
/** A loop starts this far into its file, past the silence that MP3 files begin with. */
const LEAD = 0.1;
/** A menu level from 0 to 5, as loudness. */
const loudness = (level: number) => (level / 5) ** 1.5 * 1.3;

function read(name: string): Promise<ArrayBuffer> {
  const file = `sound/${name}.mp3`;
  return fetch(window.__ART__?.[file] ?? `${import.meta.env.BASE_URL}${file}`).then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); });
}
/** Resolves to null when a file is missing or broken: the game then simply stays quiet there. */
function load(name: string): Promise<AudioBuffer | null> {
  let b = buffers.get(name);
  if (!b) {
    b = (files.get(name) ?? read(name)).then(data => mixer!.ctx.decodeAudioData(data)).catch(() => { console.warn(`Could not play public/sound/${name}.mp3`); return null; });
    files.delete(name);
    buffers.set(name, b);
  }
  return b;
}

/** Call once at the start. Fetches the sounds, and turns the audio on at the first click or key. */
export function listenForSound() {
  for (const name of SOUNDS) { const f = read(name); f.catch(() => {}); files.set(name, f); }
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, wake, { capture: true });
  document.addEventListener('visibilitychange', () => { if (mixer) void (document.hidden ? mixer.ctx.suspend() : mixer.ctx.resume()); });
}
function wake() {
  if (broken || document.hidden) return;
  if (mixer) { if (mixer.ctx.state === 'suspended') void mixer.ctx.resume(); return; }
  try {
    const ctx = new AudioContext(), limit = ctx.createDynamicsCompressor(), bus = (to: AudioNode) => { const g = ctx.createGain(); g.connect(to); return g; };
    // Only catches the loudest moments, when several sounds land at once.
    limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2;
    limit.connect(ctx.destination);
    const dip = bus(limit);
    mixer = { ctx, dip, music: bus(dip), sea: bus(limit), sound: bus(limit) };
  } catch { broken = true; return; }
  tuneSound();
  for (const name of SOUNDS) void load(name);
}
/** Applies the volumes from the menu. */
export function tuneSound() {
  if (!mixer) return;
  const { ctx } = mixer, set = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  set(mixer.music, loudness(settings.music)); set(mixer.sound, loudness(settings.sound)); set(mixer.sea, loudness(settings.sea) * 2);
  void changeMusic();
  void startSea();
}

// ---------------------------------------------------------------- short sounds

interface How { gain?: number; pan?: number; delay?: number; vary?: number; up?: number }
/** `up` raises the pitch by that many semitones. `vary` shifts the pitch a little each time, so repeated hits don't sound like a machine. */
async function play(name: Sound, { gain = 1, pan = 0, delay = 0, vary = 0, up = 0 }: How = {}) {
  if (!mixer || !settings.sound) return;
  const { ctx, sound } = mixer, asked = ctx.currentTime, buffer = await load(name);
  // Still loading at the very start: a late sound is worse than none.
  if (!buffer || ctx.currentTime - asked > 0.25) return;
  const at = Math.max(ctx.currentTime, asked + delay);
  // Two enemies struck at once should not play the same sound twice on top of itself.
  if (Math.abs(at - (lastPlayed.get(name) ?? -1)) < 0.03) return;
  lastPlayed.set(name, at);
  const source = ctx.createBufferSource(), volume = ctx.createGain(), side = ctx.createStereoPanner();
  source.buffer = buffer; source.playbackRate.value = 2 ** (up / 12) * (1 + (Math.random() * 2 - 1) * vary);
  volume.gain.value = gain; side.pan.value = pan;
  source.connect(volume).connect(side).connect(sound);
  source.start(at);
}
const HERO = -0.3;
/** Harder hits sound louder: 30 damage or more is full strength. */
const power = (n: number) => 0.65 + 0.45 * Math.min(1, n / 30);
/** Where something stands on screen (0 to 100) as left and right. */
const side = (x: number) => (x - 50) / 80;

export const sfx = {
  move: () => play('move'),
  pick: () => play('pick'),
  deny: () => play('deny'),
  keep: () => play('keep'),
  gold: () => play('gold'),
  step: () => play('step', { vary: 0.04 }),
  upgrade: () => play('upgrade'),
  /** A pearl lands in the bar. The fuller it is, the higher the note, along the same scale as the chain. */
  pearl: (part: number) => { const notes = EFFECTS.feel.scale.filter(n => n < 12), n = Math.round(part * 8); return play('pearl', { up: 12 * Math.floor(n / notes.length) + notes[n % notes.length]! }); },
  /** Something new turns over, each one a little higher. */
  reveal: (up = 0) => play('reveal', { up }),
  /** A candle is lit at the Lighthouse. */
  kindle: () => { void play('burn', { gain: 0.7, pan: 0.1 }); void play('reveal', { gain: 0.7, delay: 0.08 }); },
  draw: (cards: number) => { for (let i = 0; i < cards; i++) void play('draw', { gain: 0.8, delay: i * TIMING.cardGap / 1000, vary: 0.06, pan: -0.3 + i * 0.12 }); },
  endTurn: () => play('end-turn'),
  cast: (e: Element) => play(`cast-${ELEMENT_KEYS[e]}` as Sound, { pan: HERO, vary: 0.03 }),
  /** A card under the mouse: a little paper. */
  hover: () => play('draw', { gain: 0.4, vary: 0.08 }),
  /** Every card of a turn hits a little higher than the last, and hard hits get a deep drum under them. */
  hit: (amount: number, x: number, e: Element, nth = 0) => {
    void play(`hit-${ELEMENT_KEYS[e]}` as Sound, { gain: power(amount), pan: side(x), vary: 0.02, up: Math.min(nth, 6) * EFFECTS.feel.climb });
    if (amount >= EFFECTS.feel.heavy) void play('heavy', { gain: power(amount), pan: side(x) });
  },
  crush: (x: number, gain = 1) => play('crush', { pan: side(x) * 0.6, gain }),
  guard: () => play('guard', { pan: HERO, vary: 0.02 }),
  /** The nth link of the chain gives way, each on the next note of the scale. */
  link: (n: number, delay = 0) => play('link', { pan: HERO, delay, up: EFFECTS.feel.scale[Math.min(n, EFFECTS.feel.scale.length) - 1] ?? 0 }),
  hurt: (amount: number) => play('hurt', { gain: power(amount), pan: HERO, vary: 0.03 }),
  block: (x?: number, gain = 1) => play('block', { gain, pan: x === undefined ? HERO : side(x), vary: 0.02 }),
  /** Takes the reaction's name as the player reads it. The music steps back for a moment to let it through. */
  react: (name: string, x: number) => { const sound = name.toLowerCase() as Sound; if (!SOUNDS.includes(sound)) return; void play(sound, { pan: side(x) * 0.6 }); if (sound !== 'resonance') dip(); },
  swing: (enemy: string, x: number) => play(`swing-${SWINGS[enemy] ?? 'heavy'}`, { pan: side(x), vary: 0.04 }),
  frozen: (x: number) => play('freeze', { gain: 0.6, pan: side(x) }),
  burn: (x: number) => play('burn', { pan: side(x), vary: 0.04 }),
  mend: (gain = 1) => play('mend', { gain }),
  enrage: (gain = 1) => play('enrage', { gain }),
  toll: () => play('bell'),
  fall: (x: number) => play('fall', { pan: side(x) }),
  /** The endings take over from the music, which waits for them to finish. */
  win: () => { ending(5); void play('win', { delay: 0.5 }); },
  lose: () => { ending(8); void play('lose', { delay: 0.3 }); },
};

// ---------------------------------------------------------------- music and sea

let wanted: Track | null = null, now: Playing | null = null, turn = 0, quietUntil = 0;

function loop(buffer: AudioBuffer, length: number, to: AudioNode): AudioBufferSourceNode {
  const source = mixer!.ctx.createBufferSource();
  source.buffer = buffer; source.loop = true; source.loopStart = LEAD; source.loopEnd = LEAD + length;
  source.connect(to);
  return source;
}
function fadeOut(p: Playing, from: number, seconds: number) {
  const t = Math.max(from, mixer!.ctx.currentTime);
  p.out.gain.setTargetAtTime(0, t, seconds / 4);
  p.source.stop(t + seconds * 1.5);
}
function ending(seconds: number) {
  if (!mixer) return;
  quietUntil = mixer.ctx.currentTime + seconds;
  music(null);
}
/** Asks for a piece of music, or for silence. Asking for the one already playing changes nothing. */
export function music(track: Track | null) { wanted = track; void changeMusic(); }
async function changeMusic() {
  if (!mixer) return;
  const track = settings.music ? wanted : null;
  if ((now?.track ?? null) === track) { turn++; return; }
  const mine = ++turn, { ctx } = mixer;
  if (!track) { fadeOut(now!, ctx.currentTime, 1.2); now = null; return; }
  const buffer = await load(`music-${track}`);
  if (mine !== turn || !buffer) return;
  const old = now, fight = !IN_STEP.includes(track), t = Math.max(ctx.currentTime + 0.02, fight ? 0 : quietUntil), length = LOOPS[track];
  const inStep = old && !fight && IN_STEP.includes(old.track), at = inStep ? (((t - old.began) % length) + length) % length : 0;
  // Coming in and going out are separate, so a piece can leave smoothly while it is still arriving.
  const gain = ctx.createGain(), out = ctx.createGain(), source = loop(buffer, length, gain), fade = fight ? 0.25 : 2;
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + fade);
  gain.connect(out).connect(mixer.music); source.start(t, LEAD + at);
  if (old) fadeOut(old, t, fight ? 1 : 2);
  now = { track, source, out, began: t - at };
  // A decoded piece takes about 35 MB, so only this one and the last stay in memory.
  for (const name of [...buffers.keys()]) if (name.startsWith('music-') && name !== `music-${track}` && name !== `music-${old?.track}`) buffers.delete(name);
}
function dip() {
  if (!mixer) return;
  const { gain } = mixer.dip, t = mixer.ctx.currentTime;
  gain.cancelScheduledValues(t); gain.setTargetAtTime(0.55, t, 0.03); gain.setTargetAtTime(1, t + 0.5, 0.5);
}
let sea = false;
async function startSea() {
  if (sea || !settings.sea) return;
  sea = true;
  const buffer = await load('sea');
  if (buffer && mixer) loop(buffer, LOOPS.sea, mixer.sea).start(0, LEAD);
}
