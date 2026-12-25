import type { Emitter } from '../art/types.ts';
import { loadImage } from '../ui/assets.ts';

interface Bit { x: number; y: number; vx: number; vy: number; g: number; size: number; age: number; life: number; col: string; img: HTMLImageElement | null }
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);

/** Simple particles, measured in % of the screen width. Used for hits and for scene atmosphere. */
export class Particles {
  private bits: Bit[] = [];
  get busy() { return this.bits.length > 0; }

  async add(e: Emitter, x: number, y: number, ink: readonly string[], count = e.count) {
    const img = e.image ? await loadImage(`fx/${e.image}`) : null, cols = e.colours === 'ink' ? ink : e.colours;
    for (let i = 0; i < count && this.bits.length < 400; i++) {
      const a = ((e.angle + (Math.random() - 0.5) * e.spread) * Math.PI) / 180, v = between(e.speed);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, g: e.gravity, size: between(e.size), age: 0, life: between(e.life), col: cols[Math.floor(Math.random() * cols.length)]!, img });
    }
  }
  /** Lets a picture fall to pieces: `spots` are painted points of it with their colours, `y` from 0 (top) to 1 (feet). The top goes first, over `seconds`. */
  crumble(e: Emitter, spots: { x: number; y: number; col: string; down: number }[], seconds: number) {
    for (const p of spots) {
      const a = ((e.angle + (Math.random() - 0.5) * e.spread) * Math.PI) / 180, v = between(e.speed);
      this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, g: e.gravity, size: between(e.size), age: -p.down * seconds, life: between(e.life), col: p.col, img: null });
    }
  }
  /** `unit` is how many canvas pixels make 1% of the screen width. */
  step(g: CanvasRenderingContext2D, seconds: number, unit: number) {
    this.bits = this.bits.filter(b => (b.age += seconds) < b.life);
    for (const b of this.bits) {
      if (b.age < 0) continue;
      b.vy += b.g * seconds; b.x += b.vx * seconds; b.y += b.vy * seconds;
      const left = 1 - b.age / b.life, r = b.size * unit;
      g.globalAlpha = Math.min(1, left * 2, b.age * 8);
      if (b.img) { const w = r * 2, h = (w * b.img.naturalHeight) / b.img.naturalWidth; g.drawImage(b.img, b.x * unit - w / 2, b.y * unit - h / 2, w, h); continue; }
      g.fillStyle = b.col; g.beginPath(); g.arc(b.x * unit, b.y * unit, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
}
