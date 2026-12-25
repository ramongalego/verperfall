// The picture of a fight: fighters, ground and effects. It is told what happened (a cue) and shows it.
// It never decides anything: the battle screen and the art playground both drive it the same way.
import { EFFECTS, ELEMENT_KEYS, FIELD, TIMING } from '../art/settings.ts';
import type { Element } from '../core/types.ts';
import { calm } from '../settings.ts';
import { h } from '../ui/dom.ts';
import { playCardFx } from './cardFx.ts';
import { Fighter } from './fighter.ts';
import { sfx } from './sound.ts';
import { paintedHit, Vfx } from './vfx.ts';

export type Who = 'hero' | number;
/** What can happen on the battlefield. The battle screen makes these from combat events. */
export type Cue =
  | { t: 'cast'; card: string; element: Element; strikes: boolean; at: number[] }
  | { t: 'impact'; who: Who; amount: number; element?: Element; card?: string }
  | { t: 'burn'; who: number; amount: number }
  | { t: 'reaction'; who: number; name: string; element: Element; locked?: boolean }
  | { t: 'lunge'; who: number; blocked: boolean }
  | { t: 'freeze' | 'fall' | 'rebirth' | 'enrage' | 'grieve'; who: number }
  | { t: 'heal' | 'loss'; who: Who; amount: number }
  | { t: 'gainBlock' }
  /** A card that neither hits nor blocks: the hero takes its element in. */
  | { t: 'empower'; element: Element }
  | { t: 'saved' }
  /** An element left on you, and a wave that leaves one on everyone. */
  | { t: 'brand' | 'wave'; element: Element }
  | { t: 'end'; who: Who };

export interface Spot { slot: number; name: string; x: number; fighter: Fighter; el: HTMLElement; reaction: HTMLElement }

export class Battlefield {
  readonly el = h('section#arena');
  readonly hero: Fighter;
  readonly spots: Spot[];
  readonly vfx = new Vfx(this.el);
  /** Falling: keeps its last pose. Down: gone, no longer drawn. */
  private falling = new Set<Fighter>();
  private down = new Set<Fighter>();
  private frame = 0;

  /** Fighters come from fighters.json and public/art/fighters/<art>/. */
  constructor(hero: { art: string; name: string }, foes: { art: string; name: string }[]) {
    this.hero = new Fighter(hero.art, hero.name, true);
    this.hero.canvas.id = 'hero';
    this.spots = foes.map(({ art, name }, slot) => {
      const fighter = new Fighter(art, name), reaction = h('div.reaction', { role: 'status' });
      fighter.canvas.className = 'foe';
      return { slot, name, x: 0, fighter, reaction, el: h('div.unit', null, h('div.shade'), fighter.canvas, reaction) };
    });
    this.el.classList.toggle('pair', foes.length > 1);
    this.el.append(h('div.shade.under'), this.hero.canvas, ...this.spots.map(u => u.el), this.vfx.canvas);
    this.place();
    // The attack numbers sit just above each figure, whose height is known once its picture is in.
    for (const { fighter } of this.spots) void fighter.loaded.then(() => this.place());
  }
  /** Puts everyone where battlefield.json says. Backgrounds have no say in it. */
  place() {
    const { hero } = this, group = this.spots.length > 1 ? FIELD.pair : FIELD.alone;
    this.el.style.setProperty('--ground', `${FIELD.ground}%`);
    this.el.style.setProperty('--hero-x', `${FIELD.hero.x + hero.look.x}%`);
    this.el.style.setProperty('--hero-shade', `${FIELD.hero.width * 0.47 * hero.look.scale * hero.look.shadow}%`);
    hero.place(FIELD.hero.x, FIELD.hero.width);
    for (const u of this.spots) {
      u.x = group.x[u.slot]!;
      u.el.style.setProperty('--x', `${u.x}%`);
      u.el.style.setProperty('--shade-w', `${group.width * 0.56 * u.fighter.look.scale * u.fighter.look.shadow}%`);
      u.fighter.place(u.x, group.width);
      u.el.style.setProperty('--top', `${u.fighter.top}%`);
      // A tall enemy leaves no room above its attack number for the reaction's name, so there it goes to the side.
      u.el.classList.toggle('short', u.fighter.top < 70);
    }
  }
  start() {
    const tick = (ms: number) => {
      this.frame = requestAnimationFrame(tick);
      if (calm() || document.hidden) return;
      for (const f of this.everyone) if (!this.down.has(f)) f.draw(ms / 1000);
    };
    this.frame = requestAnimationFrame(tick);
    this.fit();
  }
  stop() { cancelAnimationFrame(this.frame); }
  fit() { for (const f of this.everyone) f.fit(); }
  private get everyone() { return [this.hero, ...this.spots.map(u => u.fighter)]; }
  who(w: Who) { return w === 'hero' ? this.hero : this.spots[w]!.fighter; }
  /** Everyone still standing goes back to idle. */
  rest() { for (const f of this.everyone) if (!this.falling.has(f)) f.set('idle'); }

  // ---------------------------------------------------------------- cues

  show(c: Cue) {
    const { vfx, hero } = this;
    switch (c.t) {
      case 'cast': {
        sfx.cast(c.element);
        if (!calm()) hero.canvas.animate(c.strikes
          ? [{ translate: '0 0' }, { translate: '-3.2% 0', offset: 0.3, easing: 'cubic-bezier(.6,0,.2,1)' }, { translate: '12.6% -1%', offset: 0.62 }, { translate: '0 0' }]
          : [{ translate: '0 0' }, { translate: '0 -3%', offset: 0.4 }, { translate: '0 0' }], TIMING.cast);
        setTimeout(() => hero.set(c.strikes ? 'attack' : 'defence'), TIMING.castPose);
        vfx.cue('cast', hero, c);
        if (!calm() && !paintedHit(c)) for (const slot of c.at) playCardFx(this.el, c.card, c.element, this.stretch(slot));
        return;
      }
      case 'gainBlock': return vfx.cue('gainBlock', hero);
      case 'empower': return vfx.cue('empower', hero, c);
      case 'impact': {
        const f = this.who(c.who);
        this.number(c.who, c.amount ? `−${c.amount}` : 'Block', c.amount);
        if (!c.amount) sfx.block(f.x); else if (c.who === 'hero') sfx.hurt(c.amount); else sfx.hit(c.amount, f.x, c.element ?? 0);
        f.set(c.amount ? 'hit' : 'defence');
        return vfx.cue(!c.amount ? 'blocked' : c.who === 'hero' ? 'wound' : 'impact', f, c);
      }
      case 'burn': this.number(c.who, `−${c.amount}`, c.amount); sfx.burn(this.who(c.who).x); return vfx.cue('burn', this.who(c.who), { amount: c.amount, element: 1 });
      case 'reaction': return this.reaction(c);
      case 'lunge': {
        const f = this.who(c.who);
        f.set('attack');
        sfx.swing(f.id, f.x);
        if (c.blocked) hero.set('defence');
        if (!calm()) f.canvas.animate([{ translate: '0', zIndex: 2 }, { translate: '7%', offset: 0.22, zIndex: 2 }, { translate: `${this.spots.length < 2 ? -40 : c.who ? -150 : -30}%`, offset: 0.5, zIndex: 2 }, { translate: '0', zIndex: 2 }], TIMING.lunge);
        return;
      }
      case 'freeze': sfx.frozen(this.who(c.who).x); return vfx.cue('freeze', this.who(c.who), { element: 2 });
      case 'heal': this.number(c.who, `+${c.amount}`); sfx.mend(c.who === 'hero' ? 1 : 0.5); return vfx.cue('heal', this.who(c.who));
      case 'loss': sfx.hurt(c.amount); return this.number(c.who, `−${c.amount}`);
      case 'rebirth': sfx.enrage(); this.glow(c.who, ['brightness(0)', 'brightness(3)', 'none'], 800); return vfx.cue('rebirth', this.who(c.who));
      case 'enrage': sfx.enrage(); this.glow(c.who, ['none', 'brightness(2) saturate(2)', 'none'], TIMING.enrage); return vfx.cue('enrage', this.who(c.who));
      case 'grieve': sfx.enrage(0.6); return this.glow(c.who, ['none', 'brightness(2) saturate(2)', 'none'], TIMING.enrage);
      case 'brand': sfx.cast(c.element); return vfx.cue('empower', hero, c);
      case 'wave': {
        sfx.cast(c.element);
        for (const f of this.everyone) if (!this.falling.has(f)) vfx.cue('empower', f, c);
        if (calm()) return;
        const sea = h(`div.wave.el-${ELEMENT_KEYS[c.element]}`);
        this.el.append(sea);
        sea.animate([{ translate: '0 100%', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.4, easing: 'ease-in-out' }, { translate: '0 6%', opacity: 1, offset: 0.6 }, { translate: '0 100%', opacity: 0 }], TIMING.wave).onfinish = () => sea.remove();
        return;
      }
      case 'saved': sfx.toll(); sfx.mend(); this.glow('hero', ['brightness(3)', 'none'], 700); return vfx.cue('saved', hero);
      case 'fall': {
        const f = this.who(c.who);
        sfx.fall(f.x); f.set('death'); this.falling.add(f);
        // The figure fades out in CSS (.unit.down); after that there is nothing left to draw.
        setTimeout(() => this.down.add(f), TIMING.fade + 300);
        return vfx.cue('fall', f);
      }
      case 'end': {
        const f = this.who(c.who);
        f.set('death'); this.falling.add(f);
        if (c.who !== 'hero') { sfx.fall(f.x); vfx.cue('fall', f); }
        // The fallen pose stays long enough to be seen.
        f.canvas.animate([{ opacity: 1, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(.85)', offset: 0.55 }, { opacity: 0, filter: 'brightness(.2)', translate: '0 6%' }], { duration: TIMING.fade, fill: 'forwards' });
      }
    }
  }
  /** The prototype's effects were drawn for one enemy in the usual spot; this stretches them to where this one stands. */
  private stretch(slot: number) {
    const from = FIELD.hero.x, k = (this.spots[slot]!.x - from) / (FIELD.alone.x[0]! - from);
    return k === 1 ? '' : `translateX(${from * (1 - k)}%) scaleX(${k})`;
  }
  private glow(who: Who, filters: string[], ms: number) { this.who(who).canvas.animate(filters.map(filter => ({ filter })), ms); }
  number(who: Who, text: string, amount = 0) {
    const power = Math.min(1, amount / EFFECTS.strongest), p = this.who(who).point('chest'), n = h('div.pop', { style: `left:${p.x}%;top:${p.y}%;--power:${power}` }, text);
    this.el.append(n);
    n.animate([{ translate: '0 0', scale: 1 + 0.5 * power }, { translate: '0 -3cqw', scale: 1, offset: 0.3 }, { translate: '0 -3.6cqw', offset: 0.7, opacity: 1 }, { translate: '0 -5cqw', opacity: 0 }], TIMING.number).onfinish = () => n.remove();
  }
  private reaction(c: Extract<Cue, { t: 'reaction' }>) {
    const { el, reaction: tag, fighter } = this.spots[c.who]!;
    tag.getAnimations().forEach(a => a.cancel());
    tag.textContent = '';
    if (!calm()) el.querySelector('.affinity')?.animate([{ scale: 1.45, filter: 'brightness(2)' }, { scale: 0.9, offset: 0.65 }, { scale: 1 }], 310);
    if (c.locked || !c.name) return;
    sfx.react(c.name, fighter.x);
    tag.textContent = c.name;
    tag.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ scale: 0.92, opacity: 0, translate: '0 1.2cqw' }, { scale: 1.04, opacity: 1, offset: 0.14 }, { scale: 1, offset: 0.27 }, { opacity: 1, offset: 0.76 }, { opacity: 0, translate: '0 -1.2cqw', scale: 0.95 }], TIMING.reaction).onfinish = () => (tag.textContent = '');
    this.vfx.cue('reaction', fighter, c);
  }
}
