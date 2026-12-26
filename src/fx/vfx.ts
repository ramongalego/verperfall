// Plays the effects described in src/art/settings/effects.json. Knows nothing about rules, damage or turns.
import type { AssetId } from '../art/manifest.ts';
import { EFFECTS, ELEMENT_KEYS } from '../art/settings.ts';
import type { CueLook, CueName, Range } from '../art/types.ts';
import type { Element } from '../core/types.ts';
import { calm, settings } from '../settings.ts';
import { artUrl, hasArt, loadImage } from '../ui/assets.ts';
import { h } from '../ui/dom.ts';
import { held, hitStop } from './cardFx.ts';
import type { Fighter } from './fighter.ts';
import { Particles } from './particles.ts';

export interface Cause { name?: string; element?: Element; card?: string; amount?: number }
interface Playing { img: HTMLImageElement; name: string; x: number; y: number; ms: number; flip: boolean; scale: number }

const at = ([a, b]: Range, power: number) => a + (b - a) * power;

/** The general cue, then the one for the element, then the card or named reaction. */
export function cueLook(name: CueName, c: Cause = {}): CueLook {
  const { cues } = EFFECTS;
  return { ...cues[name], ...(c.element !== undefined && cues[`${name}.${ELEMENT_KEYS[c.element]}`]), ...(c.card && cues[`${name}.${c.card}`]), ...(name === 'reaction' && c.name && cues[`reaction.${c.name.toLowerCase()}`]) };
}
const sheetName = (look: CueLook, c: Cause) => look.sheet?.replace('{element}', c.element === undefined ? 'none' : ELEMENT_KEYS[c.element]);
/** True once there is painted art for this hit, so the prototype's drawn effect can step aside. */
export const paintedHit = (c: Cause) => { const n = sheetName(cueLook('impact', c), c); return !!n && hasArt(`fx/${n}`); };

export class Vfx {
  readonly canvas = h<HTMLCanvasElement>('canvas.vfx', { 'aria-hidden': 'true' });
  private arena: HTMLElement;
  private sheets: Playing[] = [];
  private bits = new Particles();
  private last = 0;
  private running = false;
  private free = 0;
  constructor(arena: HTMLElement) {
    this.arena = arena;
    // Fetched before the first card, so no hit has to wait for its picture.
    if (!calm()) for (const id of Object.keys(EFFECTS.sheets)) void loadImage(`fx/${id}`);
  }

  cue(name: CueName, who: Fighter, cause: Cause = {}) {
    const look = cueLook(name, cause), go = () => this.show(look, who, cause);
    if (look.delay) setTimeout(go, look.delay); else go();
  }
  private show(look: CueLook, who: Fighter, cause: Cause) {
    if (calm() || !this.arena.isConnected) return;
    const amount = cause.amount ?? 0, power = Math.min(1, amount / EFFECTS.strongest), away = who.isHero ? -1 : 1, p = who.point(look.at ?? 'chest');
    const { flash, stop, shake, punch, flare } = look, sheet = sheetName(look, cause);
    if (flash) who.canvas.animate([{ filter: `brightness(${flash.brightness})` }, { translate: `${away * at(flash.knock, power)}% 0`, filter: 'brightness(1.6)', offset: 0.3 }, { translate: '0 0', filter: 'none' }], at(flash.ms, power));
    if (punch && settings.shake && amount >= punch.from) {
      this.arena.style.transformOrigin = `${p.x}% ${p.y}%`;
      this.arena.animate([{ scale: 1 }, { scale: at(punch.scale, power), offset: 0.16, easing: 'ease-in-out' }, { scale: 1 }], at(punch.ms, power));
    }
    if (flare && amount >= (flare.from ?? 0)) this.flare(p.x, p.y, flare, cause.element);
    if (shake && settings.shake && amount >= shake.from) {
      const d = at(shake.size, power);
      this.arena.animate([0, 1, -0.8, 0.5, -0.3, 0].map((k, i) => ({ translate: `${k * d * away}cqw ${i % 2 ? k * d * 0.4 : 0}cqw` })), at(shake.ms, power));
    }
    if (stop && amount >= stop.from) this.freeze(at(stop.ms, power));
    if (sheet) void this.sheet(sheet, p.x, p.y, who.isHero);
    if (look.particles) void this.burst(look.particles, p, cause.element);
    if (look.overlay) this.overlay(look.overlay);
  }
  /** Holds everybody and every effect still at the moment of contact. The game itself never waits for it. */
  private freeze(ms: number) {
    const now = performance.now();
    if (now + ms <= this.free) return;
    this.free = now + ms;
    hitStop(ms);
    const still = this.arena.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && (a.effect as KeyframeEffect | null)?.target instanceof HTMLCanvasElement);
    for (const a of still) a.pause();
    setTimeout(() => { for (const a of still) if (a.playState === 'paused') a.play(); }, ms);
  }
  /** A burst of light, in the color of what caused it. */
  private flare(x: number, y: number, { colour, opacity, size, ms }: NonNullable<CueLook['flare']>, element?: Element) {
    const el = h('div.flare', { style: `left:${x}%;top:${y}%;width:${size}cqw;--light:${colour ?? EFFECTS.inks[element ?? 0]![1]}` });
    this.arena.append(el);
    el.animate([{ opacity: 0, scale: 0.55 }, { opacity, scale: 1, offset: 0.14 }, { opacity: 0, scale: 1.12 }], ms).onfinish = () => el.remove();
  }
  /** Plays one sprite sheet, centered on a point given in % of the battlefield. Sheets are drawn moving left to right, as on an enemy; the hero is hit from the right, so there they flip. */
  async sheet(name: string, x: number, y: number, flip = false, scale = 1) {
    const s = EFFECTS.sheets[name], img = s && await loadImage(`fx/${name}` as AssetId);
    if (!img || calm() || !this.arena.isConnected) return;
    this.sheets.push({ img, name, x, y: this.down(y), ms: 0, flip, scale });
    this.run();
  }
  async burst(name: string, p: { x: number; y: number }, element: Element = 0) {
    const e = EFFECTS.emitters[name];
    if (!e) return;
    await this.bits.add(e, p.x, this.down(p.y), EFFECTS.inks[element]!);
    this.run();
  }
  /** The fighter's own picture crumbles into ash, from the head down, within `ms`. */
  crumble(who: Fighter, ms: number) {
    const e = EFFECTS.emitters.ash, from = who.canvas;
    if (!e || calm() || !this.arena.isConnected || !from.width) return;
    const a = this.arena.getBoundingClientRect(), b = from.getBoundingClientRect(), w = 72, tall = Math.round((w * from.height) / from.width), small = document.createElement('canvas');
    small.width = w; small.height = tall;
    const g = small.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(from, 0, 0, w, tall);
    const px = g.getImageData(0, 0, w, tall).data, body: number[] = [];
    for (let i = 0; i < w * tall; i++) if (px[i * 4 + 3]! > 120) body.push(i);
    if (!body.length) return;
    const top = Math.floor(body[0]! / w), low = Math.floor(body.at(-1)! / w), light = (n: number) => Math.round(n + (255 - n) * EFFECTS.feel.ash);
    const spots = Array.from({ length: e.count }, () => {
      const i = body[Math.floor(Math.random() * body.length)]!, row = Math.floor(i / w), k = i * 4;
      return { x: ((b.left - a.left + (((i % w) + Math.random()) / w) * b.width) / a.width) * 100, y: ((b.top - a.top + ((row + Math.random()) / tall) * b.height) / a.width) * 100, col: `rgb(${light(px[k]!)} ${light(px[k + 1]!)} ${light(px[k + 2]!)})`, down: (row - top) / Math.max(1, low - top) };
    });
    this.bits.crumble(e, spots, (ms / 1000) * 0.72);
    this.run();
  }
  overlay(name: string) {
    const o = EFFECTS.overlays[name], url = o && artUrl(`fx/${name}`);
    if (!o || !url) return;
    const el = h('div.overlay', { style: `background-image:url("${url}");mix-blend-mode:${o.blend ?? 'normal'}` });
    this.arena.append(el);
    el.animate([{ opacity: 0 }, { opacity: o.opacity, offset: 0.2 }, { opacity: 0 }], o.ms).onfinish = () => el.remove();
  }
  /** % down the battlefield -> the same distance in % of the screen width. */
  private down(y: number) { return (y * this.arena.clientHeight) / this.arena.clientWidth; }

  private run() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const { canvas } = this, k = Math.min(2, devicePixelRatio), pair = this.arena.classList.contains('pair');
    canvas.width = this.arena.clientWidth * k; canvas.height = this.arena.clientHeight * k;
    const g = canvas.getContext('2d')!, tick = (now: number) => {
      if (calm()) { this.sheets.length = 0; this.running = false; g.clearRect(0, 0, canvas.width, canvas.height); return; }
      const ms = held(now) ? 0 : Math.max(0, now - this.last), unit = canvas.width / 100;
      this.last = now;
      g.clearRect(0, 0, canvas.width, canvas.height);
      this.sheets = this.sheets.filter(p => { const s = EFFECTS.sheets[p.name]!; return (p.ms += ms) < (s.frames / s.fps) * 1000; });
      for (const p of this.sheets) {
        const s = EFFECTS.sheets[p.name]!, f = Math.floor((p.ms / 1000) * s.fps), w = p.img.naturalWidth / s.cols, hh = p.img.naturalHeight / s.rows, size = (pair ? Math.min(s.size, EFFECTS.pairSize) : s.size) * p.scale * unit, tall = (size * hh) / w;
        g.save(); g.translate(p.x * unit, p.y * unit); if (p.flip) g.scale(-1, 1);
        g.drawImage(p.img, (f % s.cols) * w, Math.floor(f / s.cols) * hh, w, hh, -size / 2, -tall / 2, size, tall);
        g.restore();
      }
      this.bits.step(g, ms / 1000, unit);
      if (!canvas.isConnected || (!this.sheets.length && !this.bits.busy)) { this.running = false; g.clearRect(0, 0, canvas.width, canvas.height); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
