import type { AssetId } from '../art/manifest.ts';
import { FIELD, lookOf, MOVES } from '../art/settings.ts';
import { POSES, type FighterLook, type Layer, type PointName, type Pose, type Sheet, type Stance } from '../art/types.ts';
import { calm } from '../settings.ts';
import { artOf, loadImage } from '../ui/assets.ts';
import { heronRig, renRig, type Rig } from './rigs.ts';

/** Where the prototype drew its images. Applied only while the original file (same size) is in place. */
const LEGACY: Record<string, { w: number; h: number; x: number; /** Height of the area it was drawn for. */ tall: number; rig?: (img: CanvasImageSource) => Rig }> = {
  'ren/idle': { w: 580, h: 505, x: 18, tall: 560, rig: renRig },
  'ren/defence': { w: 558, h: 482, x: 66, tall: 560 },
  'ash-heron/idle': { w: 725, h: 514, x: 113, tall: 582, rig: heronRig },
  'ash-heron/attack': { w: 918, h: 480, x: 8, tall: 582 },
};
/** What to show while a pose has no art of its own. */
const INSTEAD: Record<Pose | 'windup', Pose[]> = { idle: [], windup: [], attack: [], hit: ['defence'], defence: ['hit'], death: ['hit', 'defence'] };
/** Drawing units. The part of an image above its anchor is stretched to `h`, so every size of file stands equally tall.
 * There is room to the sides for long weapons and below the ground line for cloaks and tails. */
const HERO = { w: 966, h: 560 }, FOE = { w: 966, h: 582 }, BELOW = 80;
/** The labelled frame shown while there is no art. */
const STAND_IN = { w: 400, h: 470 };

interface Loaded { img: HTMLImageElement | HTMLCanvasElement; sheet?: Sheet; legacy?: (typeof LEGACY)[string]; rig?: Rig; layers: { img: HTMLImageElement; look: Layer }[] }

/** Somebody else's picture as a dark shape with a pale edge, for an enemy whose own picture is still to come. */
function shadeOf(img: HTMLImageElement) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, { fill, keep, glow, blur } = FIELD.shade;
  c.width = img.width; c.height = img.height;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1 - keep; g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1; g.shadowColor = glow; g.shadowBlur = (blur / 100) * c.height;
  g.drawImage(img, 0, 0);
  return c;
}

/** Draws one character: poses, sprite sheets and layers. Without art of its own it is the shade of another enemy, or a labelled frame. */
export class Fighter {
  readonly canvas = document.createElement('canvas');
  readonly look: FighterLook;
  readonly id: string; readonly name: string;
  /** The hero stands on the left and faces right. */
  readonly isHero: boolean;
  private spot = { x: 50, width: 38 };
  private box: { w: number; h: number };
  private poses: Partial<Record<Stance, Loaded>> = {};
  private pose: Stance = 'idle';
  private since = 0;
  private ready = false;
  /** Whose pictures it uses: its own, or those of the enemy it is a shade of. */
  private art: string;
  /** Resolves once the art is in, or known to be missing. */
  readonly loaded: Promise<void>;
  /** How far up the figure reaches where its attack number goes: 0 at the feet, 1 at the top of its area. */
  private peak = 0.9;

  constructor(id: string, name: string, hero = false) {
    this.id = id; this.name = name; this.isHero = hero; this.box = hero ? HERO : FOE;
    const own = lookOf(id);
    this.art = artOf(id);
    this.look = this.art === id ? own : { ...lookOf(this.art), scale: lookOf(this.art).scale * own.scale };
    this.loaded = this.load();
  }
  private async load() {
    const { art, look } = this;
    const load = async (p: Stance) => {
      const img = await loadImage(`fighters/${art}/${p}` as AssetId);
      if (!img) return;
      const old = LEGACY[`${art}/${p}`], legacy = old && old.w === img.width && old.h === img.height ? old : undefined;
      const layers = await Promise.all(Object.entries(look.layers).map(async ([name, l]) => ({ img: await loadImage(`fighters/${art}/${p}-${name}` as AssetId), look: l })));
      this.poses[p] = { img: art === this.id ? img : shadeOf(img), sheet: look.sheets[p], legacy, rig: legacy?.rig?.(img), layers: layers.filter((l): l is Loaded['layers'][number] => !!l.img) };
    };
    // The standing figure first, so nobody waits for the other poses to see who they are fighting.
    await load('idle');
    void Promise.all([...POSES.slice(1), ...(this.isHero ? MOVES : [])].map(load));
    this.ready = true;
    this.peak = this.measure();
    this.fit();
    this.draw(performance.now() / 1000);
  }

  // ---------------------------------------------------------------- position on the battlefield

  /** Stands the fighter at `x`, in an area `width` wide (both in % of the battlefield). */
  /** Where it stands: 0 is the left edge of the screen, 100 the right. */
  get x() { return this.spot.x + this.look.x; }
  place(x: number, width: number) {
    this.spot = { x, width };
    const { look, box } = this, w = width * look.scale, unit = w / box.w;
    Object.assign(this.canvas.style, { width: `${w}%`, left: `${x + look.x - w / 2}%`, bottom: `calc(${FIELD.ground + look.y}% - ${BELOW * unit}cqw)`, transformOrigin: `50% ${(box.h / (box.h + BELOW)) * 100}%` });
    this.fit();
  }
  /** Where a point of the body is, in % across and % down the battlefield. */
  point(name: PointName) {
    const { look, box, spot } = this, p = look.points[name];
    return { x: spot.x + look.x + (this.isHero ? 1 : -1) * p.x * (spot.width * look.scale / box.w) * box.h, y: 100 - this.reach(p.y) };
  }
  /** Where the top of the figure is, in % up the battlefield. */
  get top() { return this.reach(this.peak); }
  /** Turns a height on the figure (0 feet, 1 the top of its area) into % up the battlefield. */
  private reach(y: number) {
    const { look, box, spot } = this, arena = this.canvas.offsetParent as HTMLElement | null;
    const ratio = arena?.clientHeight ? arena.clientWidth / arena.clientHeight : 100 / 44;
    return FIELD.ground + look.y + y * (spot.width * look.scale / box.w) * box.h * ratio;
  }
  /** Finds the highest painted point near the middle, so a hat or a crown counts and a banner far to the side does not. */
  private measure() {
    const { box, look } = this, now = this.poses.idle;
    if (!now) return STAND_IN.h / box.h;
    if (now.legacy) return now.img.height / now.legacy.tall;
    const iw = now.img.width / (now.sheet?.cols ?? 1), ih = now.img.height / (now.sheet?.rows ?? 1), feet = ih * look.anchor.y;
    const half = (box.w * 0.2 * feet) / box.h, small = document.createElement('canvas'), w = (small.width = 64), rows = (small.height = 200);
    const g = small.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(now.img, iw * look.anchor.x - half, 0, half * 2, feet, 0, 0, w, rows);
    const at = g.getImageData(0, 0, w, rows).data.findIndex((v, i) => i % 4 === 3 && v > 60);
    return at < 0 ? 0.9 : 1 - Math.floor(at / 4 / w) / rows;
  }
  /** Matches the canvas to the screen's pixel density. Call when the stage changes size. */
  fit() {
    const shown = this.canvas.offsetWidth, { w, h } = this.box;
    if (!shown) return;
    const k = Math.min(1.6, Math.max(0.46, (devicePixelRatio * shown / w) * 1.28)), cw = Math.round(w * k);
    if (this.canvas.width === cw) return;
    this.canvas.width = cw; this.canvas.height = Math.round((h + BELOW) * k);
    this.draw(performance.now() / 1000);
  }

  // ---------------------------------------------------------------- drawing

  set(pose: Stance) {
    if (pose !== this.pose) this.since = performance.now() / 1000;
    this.pose = pose;
    this.draw(performance.now() / 1000);
  }
  draw(t: number) {
    if (!this.ready) return;
    const g = this.canvas.getContext('2d')!, { w, h } = this.box, still = calm();
    g.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / (h + BELOW), 0, 0);
    g.clearRect(0, 0, w, h + BELOW);
    if ((this.look.faces === 'right') !== this.isHero) { g.translate(w, 0); g.scale(-1, 1); }
    const shown = ([this.pose, ...(INSTEAD[this.pose as Pose] ?? ['attack']), 'idle'] as Stance[]).find(p => this.poses[p]), now = shown && this.poses[shown];
    if (!now) return this.standIn(g, still ? 0 : t);
    const idle = now === this.poses.idle;
    // The prototype's Ren was drawn in a narrower area (610 wide); these lines centre him in this one.
    if (now.legacy) g.translate(this.id === 'ren' ? 178 : 0, h - now.legacy.tall);
    if (idle && now.rig && !still) return now.rig(g, t);
    if (now.legacy) return g.drawImage(now.img, now.legacy.x, now.legacy.tall - now.img.height);
    if (idle && !now.sheet && !still) this.breathe(g, t);
    const size = this.look.poses?.[shown] ?? 1;
    if (size !== 1) { g.translate(w / 2, h); g.scale(size, size); g.translate(-w / 2, -h); }
    this.picture(g, now, still ? null : t);
  }
  /** The image and its layers, scaled so the feet stand on the ground line. */
  private picture(g: CanvasRenderingContext2D, { img, sheet, layers }: Loaded, t: number | null) {
    const { w, h } = this.box, { anchor } = this.look, iw = img.width / (sheet?.cols ?? 1), ih = img.height / (sheet?.rows ?? 1);
    const k = h / (ih * anchor.y), x = w / 2 - iw * anchor.x * k, frame = sheet ? this.frame(sheet, t) : 0;
    const sx = sheet ? (frame % sheet.cols) * iw : 0, sy = sheet ? Math.floor(frame / sheet.cols) * ih : 0;
    const put = (im: HTMLImageElement | HTMLCanvasElement) => g.drawImage(im, sx, sy, iw, ih, x, 0, iw * k, ih * k);
    const swing = (behind: boolean) => {
      for (const l of layers) {
        if (!!l.look.behind !== behind) continue;
        const px = x + l.look.pivot.x * iw * k, py = l.look.pivot.y * ih * k;
        g.save();
        if (t !== null) { g.translate(px, py); g.rotate((l.look.swing * Math.PI / 180) * Math.sin((t / l.look.seconds + (l.look.offset ?? 0)) * Math.PI * 2)); g.translate(-px, -py); }
        put(l.img);
        g.restore();
      }
    };
    swing(true); put(img); swing(false);
  }
  private frame(s: Sheet, t: number | null) {
    // With less motion on, show one telling frame: the last of a fall, the middle of anything else.
    if (t === null) return this.pose === 'death' ? s.frames - 1 : this.pose === 'idle' ? 0 : Math.floor(s.frames / 2);
    const n = Math.max(0, Math.floor((t - this.since) * s.fps));
    return s.loop ?? this.pose === 'idle' ? n % s.frames : Math.min(n, s.frames - 1);
  }
  /** Movement for a still image: the body swells and sways from the planted feet. */
  private breathe(g: CanvasRenderingContext2D, t: number) {
    const cx = this.box.w / 2, { h } = this.box, { breathe, sway, seconds } = this.look.idle, q = (t * Math.PI * 2) / seconds, a = Math.sin(q), b = breathe / 100;
    g.translate(cx, h);
    g.transform(1 - (b / 3) * a, 0, (sway / 100) * Math.sin(q * 0.6), 1 + b * a, 0, 0);
    g.translate(-cx, -h);
  }
  private standIn(g: CanvasRenderingContext2D, t: number) {
    const { w, h } = this.box, { w: fw, h: fh } = STAND_IN, x = (w - fw) / 2, y = h - fh;
    // Text must read the right way round even when the figure is mirrored.
    if ((this.look.faces === 'right') !== this.isHero) { g.translate(w, 0); g.scale(-1, 1); }
    this.breathe(g, t);
    g.fillStyle = '#0b1522e0'; g.fillRect(x, y, fw, fh);
    g.strokeStyle = '#c3a36a'; g.lineWidth = 4; g.setLineDash([16, 10]); g.strokeRect(x + 2, y + 2, fw - 4, fh - 4); g.setLineDash([]);
    g.textAlign = 'center'; g.fillStyle = '#ffebbd';
    g.font = 'italic bold 46px Georgia'; g.fillText(this.name, w / 2, y + 215, fw - 30);
    g.fillStyle = '#c9b690'; g.font = '24px Georgia';
    g.fillText('Art to come', w / 2, y + 258);
    g.font = '21px monospace'; g.fillText(`fighters/${this.id}/idle`, w / 2, y + fh - 28, fw - 24);
  }
}
