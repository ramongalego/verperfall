// The scenery behind (and partly in front of) every screen. Built from scenes.json; missing scenes borrow another one's.
import { EFFECTS, SCENES, sceneLayer } from '../art/settings.ts';
import { SCENE_LAYERS, type LayerLook, type SceneLayer } from '../art/types.ts';
import { Particles } from '../fx/particles.ts';
import { calm } from '../settings.ts';
import { artUrl, hasArt } from './assets.ts';
import { h } from './dom.ts';

export class Backdrop {
  readonly el = h('div#backdrop', { 'aria-hidden': 'true' });
  /** Foreground shapes. The battle puts this between its fighters and its health bars. */
  readonly front = h('div#foreground', { 'aria-hidden': 'true' });
  private scene = ''; private act = 0;
  /** The scene whose images are on screen: this one, or the one it borrows. */
  private used = '';
  private to = { x: 0, y: 0 }; private now = { x: 0, y: 0 };
  private frame = 0;
  private dust: { bits: Particles; canvas: HTMLCanvasElement } | null = null;
  private last = 0; private owed = 0;

  constructor(stage: HTMLElement) {
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      this.to = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
      this.wake();
    });
  }
  show(scene: string, act = 0) { if (scene !== this.scene || act !== this.act) { this.scene = scene; this.act = act; this.draw(); } }
  /** Rebuilds the layers. The playground calls it after every change. */
  draw() {
    const own = this.scene, borrow = SCENES.scenes[own]?.fallback, use = hasArt(`scenes/${own}/background`) || !borrow ? own : borrow;
    this.used = use;
    const tint = use !== own ? SCENES.tints[this.act] : null, make = (l: SceneLayer) => { const url = artUrl(`scenes/${use}/${l}`); return url ? this.layer(url, sceneLayer(use, l)) : null; };
    const { particles } = SCENES.scenes[own] ?? {}, emitter = particles && EFFECTS.emitters[particles.emitter];
    this.dust = emitter ? { bits: new Particles(), canvas: h<HTMLCanvasElement>('canvas.dust') } : null;
    this.el.replaceChildren(...[...SCENE_LAYERS.filter(l => l !== 'foreground').map(make), this.dust?.canvas, tint ? h('div.tint', { style: `background:linear-gradient(${tint.join()})` }) : null].filter(x => !!x));
    this.front.replaceChildren(...[make('foreground')].filter(x => !!x));
    this.wake();
  }
  private layer(url: string, l: LayerLook) {
    const picture = h('div', { style: `background-image:url("${url}");background-size:${l.drift?.tile ? '50% 100%' : l.stretch ? '100% 100%' : 'cover'}` });
    // Bigger than the screen by its own movement, so an edge never shows.
    const x = l.depth + (l.drift && !l.drift.tile ? Math.abs(l.drift.x) : 0), y = l.depth + (l.drift && !l.drift.tile ? Math.abs(l.drift.y) : 0);
    if (l.drift?.tile) picture.style.width = '200%';
    if (!calm() && l.drift) picture.animate(l.drift.tile ? [{ translate: '0 0' }, { translate: `${l.drift.x < 0 ? '-50%' : '50%'} 0` }] : [{ translate: `${-l.drift.x}cqw ${-l.drift.y}cqw` }, { translate: `${l.drift.x}cqw ${l.drift.y}cqw` }],
      { duration: l.drift.seconds * 1000, iterations: Infinity, direction: l.drift.tile ? 'normal' : 'alternate', easing: l.drift.tile ? 'linear' : 'ease-in-out' });
    if (l.drift?.tile && l.drift.x > 0) picture.style.left = '-100%';
    if (!calm() && l.pulse) picture.animate([{ opacity: 1 }, { opacity: l.pulse.to / (l.opacity || 1) }], { duration: l.pulse.seconds * 500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    return h('div.layer', { style: `--depth:${l.depth};inset:${-y}cqw ${-x}cqw;opacity:${l.opacity ?? 1};mix-blend-mode:${l.blend ?? 'normal'}` }, picture);
  }
  private get moves() { return SCENE_LAYERS.some(l => hasArt(`scenes/${this.used}/${l}`) && sceneLayer(this.used, l).depth); }
  private wake() {
    if (this.frame || calm() || (!this.dust && !this.moves)) return;
    this.last = performance.now();
    const tick = (t: number) => {
      const { now, to, dust } = this, s = Math.min(0.1, (t - this.last) / 1000), k = Math.min(1, s * 4);
      this.last = t;
      now.x += (to.x - now.x) * k; now.y += (to.y - now.y) * k;
      for (const e of [this.el, this.front]) { e.style.setProperty('--px', now.x.toFixed(4)); e.style.setProperty('--py', now.y.toFixed(4)); }
      if (dust) this.float(dust, s);
      const still = Math.hypot(to.x - now.x, to.y - now.y) < 0.002;
      this.frame = calm() || (still && !dust) ? 0 : requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  private float({ bits, canvas }: NonNullable<Backdrop['dust']>, seconds: number) {
    const p = SCENES.scenes[this.scene]!.particles!, e = EFFECTS.emitters[p.emitter]!, w = Math.round(canvas.clientWidth);
    if (canvas.width !== w) { canvas.width = w; canvas.height = canvas.clientHeight; }
    for (this.owed += p.rate * seconds; this.owed >= 1; this.owed--) void bits.add(e, Math.random() * 100, Math.random() * 62.5, EFFECTS.inks[0]!, 1);
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, canvas.width, canvas.height);
    bits.step(g, seconds, canvas.width / 100);
  }
}
