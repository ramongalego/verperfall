// The picture of a fight: fighters, ground and effects. It is told what happened (a cue) and shows it.
// It never decides anything: the battle screen and the art playground both drive it the same way.
import { EFFECTS, ELEMENT_KEYS, FIELD, TIMING } from '../art/settings.ts';
import type { Element } from '../core/types.ts';
import { artUrl, hasArt } from '../ui/assets.ts';
import { calm } from '../settings.ts';
import { h } from '../ui/dom.ts';
import { playCardFx } from './cardFx.ts';
import { Fighter } from './fighter.ts';
import { sfx } from './sound.ts';
import { paintedHit, Vfx } from './vfx.ts';

export type Who = 'hero' | number;
/** The element that broke a link, where the screen remembers it. */
export type Mark = Element | null;
/** What can happen on the battlefield. The battle screen makes these from combat events. */
export type Cue =
  | { t: 'cast'; card: string; element: Element; strikes: boolean; at: number[]; amount?: number; /** Below 1 for a card played ahead of the animations. */ pace?: number; /** A bigger blow than a plain card: it spends the meter, or is the finisher. */ move?: 'spend' | 'finisher' }
  /** `nth` counts the cards of a turn, `stopped` is what Block took, `last` the blow that ends the fight, and `by` who struck the hero. */
  | { t: 'impact'; who: Who; amount: number; element?: Element; card?: string; nth?: number; stopped?: number; last?: boolean; by?: number }
  | { t: 'burn'; who: number; amount: number; last?: boolean }
  /** `nth` counts the reactions of a turn: later ones look and sound bigger. */
  | { t: 'reaction'; who: number; name: string; element: Element; locked?: boolean; weak?: boolean; nth?: number }
  | { t: 'lunge'; who: number; blocked: boolean }
  | { t: 'freeze' | 'fall' | 'rebirth' | 'enrage' | 'grieve' | 'stagger'; who: number }
  /** A boss takes its second shape: its name, what it says, and the colour the scene keeps from then on. */
  | { t: 'change'; who: number; name: string; words: string; element: Element }
  | { t: 'heal' | 'loss'; who: Who; amount: number }
  | { t: 'gainBlock'; amount: number; element?: Element }
  /** An enemy's turn without an attack: it grows stronger, raises armour, puts something on you, or draws back for the next blow. */
  | { t: 'gather' | 'brace'; who: number; amount: number }
  | { t: 'curse'; who: number; words: string }
  | { t: 'windup'; who: number }
  /** The hero's finisher gathers. `links` holds the element that broke each link, where the screen remembers it. */
  | { t: 'finale'; name: string; links: Mark[]; at: number[] }
  /** The blow of a card that spent the meter: which links went into it, and how many there are. */
  | { t: 'spent'; who: Who; links: Mark[]; of: number }
  /** The hero's finisher lands and the fight goes on. If it ends the fight, the last blow says so instead. */
  | { t: 'finisher'; who: number }
  /** A card that neither hits nor blocks: the hero takes its element in. */
  | { t: 'empower'; element: Element }
  | { t: 'saved' }
  /** An element left on you, and a wave that leaves one on everyone. */
  | { t: 'brand'; element: Element }
  /** `art` names the painted wave. Without that picture it is a wash of the element's light. */
  | { t: 'wave'; element: Element; art: string }
  /** The fight is over. A boss takes its time to fall. */
  | { t: 'end'; who: Who; boss?: boolean };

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
  /** The Block around the hero. */
  private readonly shell = h('div.shell');
  private mood: HTMLElement | null = null;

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
    this.el.append(h('div.shade.under'), this.hero.canvas, this.shell, ...this.spots.map(u => u.el), this.vfx.canvas);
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
        const reach = 0.75 + 0.6 * Math.min(1, (c.amount ?? 0) / EFFECTS.strongest);
        if (!calm()) hero.canvas.animate(c.strikes
          ? [{ translate: '0 0', rotate: '0deg' }, ...FIELD.moves[ELEMENT_KEYS[c.element]!]!.map((m, i) => ({ translate: `${m.x * reach}% ${m.y * reach}%`, rotate: `${m.turn * reach}deg`, offset: m.at, easing: i ? 'ease' : 'cubic-bezier(.6,0,.2,1)' })), { translate: '0 0', rotate: '0deg' }]
          : [{ translate: '0 0' }, { translate: '0 -3%', offset: 0.4 }, { translate: '0 0' }], TIMING.cast * (c.pace ?? 1));
        setTimeout(() => hero.set(c.strikes ? `attack-${c.move ?? ELEMENT_KEYS[c.element]!}` : 'defence'), TIMING.castPose * (c.pace ?? 1));
        vfx.cue('cast', hero, c);
        if (!calm() && !paintedHit(c)) for (const slot of c.at) playCardFx(this.el, c.card, c.element, this.stretch(slot));
        return;
      }
      case 'finale': return this.finale(c);
      case 'spent': {
        const f = this.who(c.who), share = c.links.length / c.of;
        if (c.who !== 'hero') sfx.crush(f.x, share);
        this.scatter(c.who, c.links, share);
        return vfx.cue('spent', f, { amount: share * EFFECTS.strongest });
      }
      case 'finisher': sfx.crush(this.who(c.who).x); return vfx.cue('finisher', this.who(c.who));
      case 'gainBlock': {
        const { shell } = this;
        sfx.guard(); this.number('hero', `+${c.amount}`, c.amount, 'steel', 'feet');
        if (c.element !== undefined) shell.className = `shell el-${ELEMENT_KEYS[c.element]}`;
        if (!calm()) shell.animate([{ scale: 1.5, opacity: 0, filter: 'brightness(2.6)', easing: 'ease-in' }, { scale: 0.95, opacity: 1, filter: 'brightness(2)', offset: 0.45 }, { scale: 1 }], TIMING.shell);
        return vfx.cue('gainBlock', hero);
      }
      case 'gather': {
        const f = this.who(c.who);
        sfx.enrage(0.6); this.number(c.who, `+${c.amount}`, c.amount, 'gold'); f.set('idle');
        this.heave(f, [{ scale: 1, filter: 'none' }, { scale: 0.97, filter: 'brightness(.7)', offset: 0.25 }, { scale: 1.07, filter: 'brightness(1.7) saturate(1.5)', offset: 0.5 }, { scale: 1, filter: 'none' }]);
        return vfx.cue('stagger', f);
      }
      case 'brace': {
        const f = this.who(c.who);
        sfx.block(f.x); this.number(c.who, `+${c.amount}`, c.amount, 'steel'); f.set('defence');
        this.heave(f, [{ translate: '0', filter: 'none' }, { translate: '2.5% 0', filter: 'brightness(1.6)', offset: 0.35 }, { translate: '0', filter: 'none' }]);
        return vfx.cue('gainBlock', f);
      }
      case 'curse': {
        const f = this.who(c.who);
        f.set('attack'); sfx.cast(3); this.number('hero', c.words, EFFECTS.strongest / 3, 'violet');
        this.heave(f, [{ translate: '0', filter: 'none' }, { translate: '-4% -1%', filter: 'brightness(1.35) saturate(1.4)', offset: 0.4 }, { translate: '0', filter: 'none' }]);
        this.glow('hero', ['none', 'brightness(.55) saturate(.4)', 'none'], TIMING.quiet);
        return vfx.cue('empower', hero, { element: 3 });
      }
      case 'windup': {
        const f = this.who(c.who);
        sfx.swing(f.id, f.x); f.set('attack');
        this.heave(f, [{ translate: '0', scale: 1, filter: 'none' }, { translate: '6% 0', scale: 1.05, filter: 'brightness(.75)', offset: 0.45 }, { translate: '6% 0', scale: 1.06, filter: 'brightness(1.5)', offset: 0.7 }, { translate: '0', scale: 1, filter: 'none' }]);
        return;
      }
      case 'empower': return vfx.cue('empower', hero, c);
      case 'impact': {
        const f = this.who(c.who), mine = c.who === 'hero';
        this.number(c.who, c.amount ? `−${c.amount}` : 'Blocked', c.amount || Math.min(c.stopped ?? 0, EFFECTS.strongest / 2), !c.amount ? 'steel' : mine ? 'blood' : c.element === undefined ? '' : `el-${ELEMENT_KEYS[c.element]}`);
        if (!c.amount) sfx.block(f.x); else if (mine) { sfx.hurt(c.amount); if (c.stopped) sfx.block(undefined, 0.6); } else sfx.hit(c.amount, f.x, c.element ?? 0, c.nth);
        f.set(c.amount ? 'hit' : 'defence');
        // Nothing got through: whoever struck is thrown off balance.
        if (mine && !c.amount && c.by !== undefined && !calm()) this.who(c.by).canvas.animate([{ rotate: '0deg' }, { rotate: '7deg', offset: 0.25, easing: 'ease-in-out' }, { rotate: '-1.5deg', offset: 0.7 }, { rotate: '0deg' }], TIMING.stagger);
        if (mine && c.stopped) this.struck(c.stopped, !c.amount);
        vfx.cue(!c.amount ? 'blocked' : mine ? 'wound' : 'impact', f, c.amount ? c : { ...c, element: undefined, amount: c.stopped ?? 0 });
        if (c.last) this.kill(f, c.amount);
        return;
      }
      case 'burn': this.number(c.who, `−${c.amount}`, c.amount); sfx.burn(this.who(c.who).x); vfx.cue('burn', this.who(c.who), { amount: c.amount, element: 1 }); if (c.last) this.kill(this.who(c.who), c.amount); return;
      case 'reaction': return this.reaction(c);
      case 'lunge': {
        const f = this.who(c.who);
        f.set('attack');
        sfx.swing(f.id, f.x);
        if (c.blocked) hero.set('defence');
        if (!calm()) f.canvas.animate([{ translate: '0', zIndex: 2 }, { translate: '7%', offset: 0.22, zIndex: 2 }, { translate: `${this.spots.length < 2 ? -75 : c.who ? -150 : -45}%`, offset: 0.5, zIndex: 2 }, { translate: '0', zIndex: 2 }], TIMING.lunge);
        return;
      }
      case 'freeze': sfx.frozen(this.who(c.who).x); return vfx.cue('freeze', this.who(c.who), { element: 2 });
      case 'heal': this.number(c.who, `+${c.amount}`); sfx.mend(c.who === 'hero' ? 1 : 0.5); return vfx.cue('heal', this.who(c.who));
      case 'loss': sfx.hurt(c.amount); return this.number(c.who, `−${c.amount}`);
      case 'rebirth': sfx.enrage(); this.glow(c.who, ['brightness(0)', 'brightness(3)', 'none'], 800); return vfx.cue('rebirth', this.who(c.who));
      case 'enrage': sfx.enrage(); this.glow(c.who, ['none', 'brightness(2) saturate(2)', 'none'], TIMING.enrage); return vfx.cue('enrage', this.who(c.who));
      case 'stagger': { const f = this.who(c.who); sfx.crush(f.x, 0.7); sfx.enrage(0.6); this.glow(c.who, ['brightness(3)', 'brightness(.4)', 'brightness(1.8)', 'none'], TIMING.enrage); return vfx.cue('stagger', f); }
      case 'change': return this.change(c);
      case 'grieve': sfx.enrage(0.6); return this.glow(c.who, ['none', 'brightness(2) saturate(2)', 'none'], TIMING.enrage);
      case 'brand': sfx.cast(c.element); return vfx.cue('empower', hero, c);
      case 'wave': {
        sfx.cast(c.element);
        for (const f of this.everyone) if (!this.falling.has(f)) vfx.cue('empower', f, c);
        if (calm()) return;
        const url = artUrl(`fx/${c.art}`), sea = h(`div.wave.el-${ELEMENT_KEYS[c.element]}${url ? '.painted' : ''}`, url ? { style: `background-image:url("${url}")` } : null);
        this.el.append(sea);
        sea.animate([{ translate: '0 100%', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.4, easing: 'ease-in-out' }, { translate: '0 6%', opacity: 1, offset: 0.6 }, { translate: '0 100%', opacity: 0 }], TIMING.wave).onfinish = () => sea.remove();
        return;
      }
      case 'saved': sfx.toll(); sfx.mend(); this.glow('hero', ['brightness(3)', 'none'], 700); return vfx.cue('saved', hero);
      case 'fall': {
        const f = this.who(c.who);
        sfx.fall(f.x); f.set('death'); this.falling.add(f);
        this.crumble(f);
        // The figure fades out in CSS (.unit.down); after that there is nothing left to draw.
        setTimeout(() => this.down.add(f), TIMING.fade + 300);
        sfx.crush(f.x, 0.6);
        return vfx.cue('felled', f);
      }
      case 'end': {
        const f = this.who(c.who);
        f.set('death'); this.falling.add(f);
        this.shell.classList.remove('up');
        if (c.who !== 'hero') { sfx.fall(f.x); vfx.cue('fall', f); }
        if (c.boss) return this.toppled(f);
        if (c.who !== 'hero' && !calm()) return this.crumble(f);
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
  /** An enemy moving in place. */
  private heave(f: Fighter, frames: Keyframe[]) { if (!calm()) f.canvas.animate(frames, { duration: TIMING.quiet, easing: 'ease-in-out' }); }
  private glow(who: Who, filters: string[], ms: number) { this.who(who).canvas.animate(filters.map(filter => ({ filter })), ms); }
  number(who: Who, text: string, amount = 0, tone = '', at: 'chest' | 'feet' = 'chest') {
    const power = Math.min(1, amount / EFFECTS.strongest), p = this.who(who).point(at), tilt = Math.random() * 10 - 5;
    // Two blocked blows in a row are one word, not two on top of each other.
    if (text === 'Blocked') for (const o of this.el.querySelectorAll(`.pop[data-who="${who}"]`)) if (o.textContent === text) o.remove();
    // Numbers still on screen push the next one aside, by the room the widest of them needs, so quick hits stay readable.
    const others = [...this.el.querySelectorAll<HTMLElement>(`.pop[data-who="${who}"]`)], n = h(`div.pop${tone ? `.${tone}` : ''}`, { 'data-who': who, style: `left:${p.x}%;top:${p.y}%;--power:${power}` }, text);
    this.el.append(n);
    const wide = Math.max(...[n, ...others].map(o => o.offsetWidth)) / this.el.offsetWidth * 120;
    // Three side by side, then a row above them.
    if (others.length) { n.style.left = `${Math.min(95, p.x + [0, 1, -1][others.length % 3]! * wide)}%`; n.style.top = `${p.y - Math.floor(others.length / 3) % 3 * n.offsetHeight / this.el.offsetHeight * 90}%`; }
    // It slams in larger than life, settles, hangs, and drifts off.
    n.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ scale: 0.4, opacity: 0, rotate: `${tilt * 3}deg`, translate: '0 .8cqw' }, { scale: 1.3 + 0.6 * power, opacity: 1, rotate: `${tilt}deg`, translate: '0 0', offset: 0.08, easing: 'ease-in' }, { scale: 0.94, rotate: `${tilt}deg`, offset: 0.18 }, { scale: 1, rotate: `${tilt}deg`, translate: '0 -.5cqw', offset: 0.26 }, { translate: '0 -2.2cqw', rotate: `${tilt}deg`, offset: 0.72, opacity: 1 }, { translate: '0 -4cqw', rotate: `${tilt}deg`, opacity: 0 }], TIMING.number).onfinish = () => n.remove();
  }
  /** The world goes dark and the broken links hang in the air. They give way one by one, then whip into everyone they hit. The blow follows after TIMING.finale. */
  private finale({ name, links, at }: Extract<Cue, { t: 'finale' }>) {
    this.hero.set('windup');
    const { finale, finaleSnap, whip } = TIMING, first = Math.max(0, finale - whip - finaleSnap * (links.length + 1)), all = finale + whip * 2;
    const rings = links.map(e => h(`i${e === null ? '' : `.el-${ELEMENT_KEYS[e]}`}`)), words = h('b', null, name), dusk = h('div.dusk'), el = h('div.finale', null, h('div.rings', null, ...rings), words);
    this.el.append(dusk, el);
    dusk.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: finale / all }, { opacity: 0 }], { duration: all, fill: 'both' }).onfinish = () => { dusk.remove(); el.remove(); };
    const arena = this.el.getBoundingClientRect(), to = at.map(i => this.who(i).point('chest'));
    words.animate([{ scale: 2.6, opacity: 0, easing: 'ease-in' }, { scale: 0.94, opacity: 1, offset: 0.22 }, { scale: 1, offset: 0.34 }, { scale: 1, opacity: 1, offset: 0.75 }, { scale: 1.06, opacity: 0 }], { duration: Math.max(0, all - first - finaleSnap), delay: first + finaleSnap, fill: 'both' });
    rings.forEach((r, i) => {
      const box = r.getBoundingClientRect(), p = to[i % to.length]!, x = arena.left + (p.x / 100) * arena.width - box.left - box.width / 2, y = arena.top + (p.y / 100) * arena.height - box.top - box.height / 2;
      r.animate([{ opacity: 0, translate: '-2cqw -1cqw' }, { opacity: 1, translate: '0 0' }], { duration: first, fill: 'both', easing: 'ease-out' });
      setTimeout(() => {
        if (!el.isConnected) return;
        sfx.link(i + 1);
        r.classList.add('broken');
        r.animate([{ scale: 1.8, filter: 'brightness(3)' }, { scale: 1, filter: 'none' }], finaleSnap * 3);
        // Each link that gives way jolts the hero, the last ones hardest.
        const pull = 0.5 + i * 0.35;
        this.hero.canvas.animate([{ translate: '0 0', filter: 'none' }, { translate: `${i % 2 ? pull : -pull}% ${-pull / 3}%`, filter: `brightness(${1.2 + i * 0.12})`, offset: 0.3 }, { translate: '0 0', filter: 'none' }], finaleSnap * 2);
      }, first + i * finaleSnap);
      r.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x}px, ${y}px) rotate(${200 + i * 40}deg) scale(.55)`, opacity: 1, offset: 0.92 }, { transform: `translate(${x}px, ${y}px) rotate(${200 + i * 40}deg) scale(.3)`, opacity: 0 }], { duration: whip, delay: finale - whip - (links.length - 1 - i) * 10, easing: 'cubic-bezier(.5,-.3,.9,.6)', fill: 'forwards' });
    });
  }
  /** Links leave the meter one after the other, gather at the fist, and go in with the blow `ms` from now. */
  release(links: Mark[], from: HTMLElement, who: Who, ms: number) {
    links.forEach((_, i) => sfx.link(i + 1, (i * TIMING.linkGap) / 1000));
    if (calm() || !from.offsetParent) return;
    const a = this.el.getBoundingClientRect(), slots = from.querySelectorAll('i'), whole = from.getBoundingClientRect(), unit = a.width / 100;
    const spot = (q: { x: number; y: number }) => ({ x: (q.x / 100) * a.width, y: (q.y / 100) * a.height }), fist = spot(this.hero.point('weapon')), to = spot(this.who(who).point('chest'));
    links.forEach((e, i) => {
      const b = slots.length ? slots[i]!.getBoundingClientRect() : { left: whole.left + (whole.width * i) / links.length, top: whole.top, width: whole.width / links.length, height: whole.height };
      const r = this.link(e), turn = (i / links.length) * Math.PI * 2, delay = i * TIMING.linkGap;
      const put = (x: number, y: number, spin: number, size: number) => `translate(${x}px, ${y}px) rotate(${spin}deg) scale(${size})`;
      r.animate([
        { transform: put(b.left - a.left + b.width / 2, b.top - a.top + b.height / 2, 0, 0.45), easing: 'cubic-bezier(.2,.8,.4,1)' },
        { transform: put(fist.x + Math.cos(turn) * 2.6 * unit, fist.y + Math.sin(turn) * 2.2 * unit, 160 + i * 50, 1), offset: 0.56, easing: 'cubic-bezier(.7,-.25,1,.6)' },
        { transform: put(to.x, to.y, 420 + i * 50, 0.7) },
      ], { duration: Math.max(60, ms - delay), delay, fill: 'backwards' }).onfinish = () => r.remove();
    });
  }
  /** Both halves of every link fly off whoever the blow landed on, then fall. The painted burst takes their place once it exists, larger the greater the `share` of the meter that went into it. */
  scatter(who: Who, links: Mark[], share = 1) {
    if (calm()) return;
    if (hasArt('fx/chain-burst')) { const p = this.who(who).point('chest'); return void this.vfx.sheet('chain-burst', p.x, p.y, false, 0.5 + 0.5 * share); }
    const p = this.who(who).point('chest'), { width, height } = this.el.getBoundingClientRect(), x = (p.x / 100) * width, y = (p.y / 100) * height, unit = width / 100, all = links.length * 2;
    for (let i = 0; i < all; i++) {
      const r = this.link(links[i >> 1]!, i % 2 ? '.right' : '.left'), way = Math.PI * (1 + (i + 0.2 + Math.random() * 0.6) / all), far = (9 + Math.random() * 8) * unit, dx = Math.cos(way) * far, dy = Math.sin(way) * far * 0.7, spin = (i % 2 ? 1 : -1) * (200 + Math.random() * 300);
      r.animate([
        { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(.8)`, opacity: 1, easing: 'cubic-bezier(.1,.8,.4,1)' },
        { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${spin}deg) scale(.8)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translate(${x + dx * 1.35}px, ${y + dy + 13 * unit}px) rotate(${spin * 1.7}deg) scale(.6)`, opacity: 0 },
      ], TIMING.scatter * (0.85 + Math.random() * 0.3)).onfinish = () => r.remove();
    }
  }
  private link(e: Mark, half = '') {
    const r = h(`div.loose${half}${e === null ? '' : `.el-${ELEMENT_KEYS[e]}`}`);
    this.el.append(r);
    return r;
  }
  /** How much Block the hero has, and how much of the coming attack it stops: the shell is thin when it will not be enough. */
  ward(amount: number, cover: number) {
    this.shell.classList.toggle('up', amount > 0);
    this.shell.style.setProperty('--cover', String(cover));
  }
  /** Something hit the shell. It throws sparks back, and shatters if something got through. */
  private struck(amount: number, held: boolean) {
    if (calm()) return;
    const { shell } = this, p = this.hero.point('chest'), edge = { x: p.x + FIELD.shell, y: p.y };
    shell.animate(held ? [{ filter: 'brightness(3.2)', scale: 0.96 }, { filter: 'brightness(1.8)', scale: 1.03, offset: 0.35 }, { filter: 'none', scale: 1 }] : [{ filter: 'brightness(3.2)', scale: 1, opacity: 1 }, { scale: 1.3, opacity: 0 }], TIMING.shell);
    void this.vfx.burst(held ? 'ward' : 'shards', edge, 2);
    if (held && amount >= EFFECTS.feel.heavy) void this.vfx.burst('ward', edge, 2);
  }
  /** Colors the scene for as long as the fight lasts, or lets the color go again. */
  tint(element: Element | null) {
    const { mood } = this;
    this.mood = null;
    if (mood) { if (calm()) mood.remove(); else mood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TIMING.fade, fill: 'forwards' }).onfinish = () => mood.remove(); }
    if (element === null) return;
    this.mood = h(`div.mood.el-${ELEMENT_KEYS[element]}`);
    this.el.prepend(this.mood);
    if (!calm()) this.mood.animate([{ opacity: 0 }, { opacity: 1 }], TIMING.change);
  }
  /** Night falls on everyone but the boss. It says its piece under its new name, and the light that returns is not the same. */
  private change({ who, name, words, element }: Extract<Cue, { t: 'change' }>) {
    const f = this.who(who), { change } = TIMING;
    sfx.enrage(); sfx.toll();
    this.tint(element);
    this.vfx.cue('change', f, { element });
    if (calm()) return;
    const dusk = h('div.dusk'), title = h(`div.change.el-${ELEMENT_KEYS[element]}`, null, h('b', null, name), words ? h('i', null, `“${words}”`) : null);
    this.el.append(dusk, title);
    dusk.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: change, fill: 'both' });
    this.hero.canvas.animate([{ filter: 'none' }, { filter: 'brightness(.22)', offset: 0.12 }, { filter: 'brightness(.22)', offset: 0.8 }, { filter: 'none' }], change);
    f.canvas.animate([{ filter: 'brightness(0)', scale: 1 }, { filter: 'brightness(0)', scale: 0.97, offset: 0.16, easing: 'ease-out' }, { filter: 'brightness(2.6) saturate(1.6)', scale: 1.05, offset: 0.24 }, { filter: 'brightness(1.25)', scale: 1.02, offset: 0.45 }, { filter: 'none', scale: 1 }], change);
    title.animate([{ opacity: 0 }, { opacity: 0, offset: 0.18 }, { opacity: 1, offset: 0.24 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: change, fill: 'both' });
    title.firstElementChild!.animate([{ scale: 1.7, translate: '2cqw 0' }, { scale: 1.7, translate: '2cqw 0', offset: 0.18, easing: 'ease-in' }, { scale: 0.97, translate: '0 0', offset: 0.27 }, { scale: 1, offset: 0.32 }, { scale: 1.03 }], { duration: change, fill: 'both' });
    title.children[1]?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1, offset: 0.52 }, { opacity: 1 }], { duration: change, fill: 'both' });
  }
  /** The curtain goes up again, sooner if the player does not want to wait. */
  lift() {
    for (const el of this.el.querySelectorAll<HTMLElement>('.dusk, .change')) el.remove();
    for (const f of this.everyone) if (!this.falling.has(f)) for (const a of f.canvas.getAnimations()) a.cancel();
  }
  /** A boss does not simply fall. It stands there a moment, going dark, then comes apart slowly while the light returns. */
  private toppled(f: Fighter) {
    const { bossHold, bossFade } = TIMING;
    this.tint(null);
    if (calm()) return;
    const dusk = h('div.dusk'), dawn = h('div.dawn');
    this.el.append(dusk, dawn);
    dusk.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.1 }, { opacity: 0.85, offset: 0.4 }, { opacity: 0 }], { duration: bossHold + bossFade, fill: 'both' }).onfinish = () => dusk.remove();
    dawn.animate([{ opacity: 0 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: bossFade, delay: bossHold, fill: 'both' }).onfinish = () => dawn.remove();
    f.canvas.animate([{ filter: 'brightness(3)', translate: '3% 0' }, { filter: 'brightness(.35)', translate: '0 0', offset: 0.2 }, { filter: 'brightness(1.3)', offset: 0.45 }, { filter: 'brightness(.35)', offset: 0.7 }, { filter: 'brightness(2.4)' }], { duration: bossHold, fill: 'forwards' });
    setTimeout(() => { if (!f.canvas.isConnected) return; sfx.crush(f.x); sfx.fall(f.x); this.vfx.cue('kill', f, { amount: EFFECTS.strongest }); this.crumble(f, bossFade); }, bossHold);
  }
  /** An enemy reels back and turns to ash from the head down. */
  private crumble(f: Fighter, ms = TIMING.fade) {
    if (calm()) return;
    const { canvas } = f;
    canvas.classList.add('ashen');
    canvas.animate([{ translate: '0 0', rotate: '0deg', filter: 'brightness(2.4)' }, { translate: '5% 0', rotate: '3deg', filter: 'brightness(1.1)', offset: 0.22, easing: 'ease-out' }, { translate: '6.5% 1%', rotate: '4deg', filter: 'brightness(.6)' }], { duration: ms, fill: 'forwards' });
    canvas.animate([{ maskPosition: '0 100%', offset: 0.16 }, { maskPosition: '0 0%' }], { duration: ms, fill: 'both' });
    // Once the blow has let go of it, so the ash comes from the pose it falls in.
    setTimeout(() => { if (canvas.isConnected) this.vfx.crumble(f, ms * 0.9); }, ms * 0.12);
  }
  /** The blow that ends a fight. */
  private kill(f: Fighter, amount: number) { sfx.crush(f.x); this.vfx.cue('kill', f, { amount }); }
  /** A spark flies from an enemy to something on the battlefield, such as the hero's chain, or `back` from there. Resolves when it gets there. */
  async spark(from: number, to: HTMLElement) {
    if (calm() || !to.offsetParent) return;
    const a = this.el.getBoundingClientRect(), b = to.getBoundingClientRect(), p = this.who(from).point('chest'), x0 = (p.x / 100) * a.width, y0 = (p.y / 100) * a.height, x1 = b.left - a.left + b.width / 2, y1 = b.top - a.top + b.height / 2;
    // A short tail follows the head along the same arc.
    await Promise.all([0, 1, 2, 3].map(async i => {
      const el = h('div.spark', { style: `--i:${i}` });
      this.el.append(el);
      const steps = Array.from({ length: 9 }, (_, j) => { const k = j / 8; return { transform: `translate(${x0 + (x1 - x0) * k}px, ${y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * a.height * 0.13}px)`, opacity: j ? 1 : 0 }; });
      await el.animate(steps, { duration: TIMING.spark, delay: i * 16, easing: 'cubic-bezier(.45,0,.8,.6)', fill: 'both' }).finished.catch(() => {});
      el.remove();
    }));
  }
  private reaction(c: Extract<Cue, { t: 'reaction' }>) {
    const { el, reaction: tag, fighter } = this.spots[c.who]!;
    tag.getAnimations().forEach(a => a.cancel());
    tag.textContent = '';
    if (!calm()) el.querySelector('.affinity')?.animate([{ scale: 1.45, filter: 'brightness(2)' }, { scale: 0.9, offset: 0.65 }, { scale: 1 }], 310);
    if (c.locked || !c.name) return;
    sfx.react(c.name, fighter.x);
    const size = (1 + 0.09 * Math.min(4, (c.nth ?? 1) - 1)) * (c.weak ? 0.78 : 1);
    tag.textContent = c.weak ? `${c.name} ½` : c.name;
    tag.className = `reaction el-${ELEMENT_KEYS[c.element]}`;
    tag.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ scale: 2 * size, opacity: 0, easing: 'ease-in' }, { scale: 0.93 * size, opacity: 1, offset: 0.1 }, { scale: 1.03 * size, offset: 0.16 }, { scale: size, offset: 0.22 }, { scale: size, opacity: 1, offset: 0.76 }, { opacity: 0, translate: '0 -1.2cqw', scale: 0.96 * size }], TIMING.reaction).onfinish = () => (tag.textContent = '');
    this.vfx.cue('reaction', fighter, c);
  }
}
