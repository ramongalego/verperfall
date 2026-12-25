import type { App, View } from '../app.ts';
import { CARD_LIST, cardName, stats } from '../content/cards.ts';
import { ALL, ELEMENTS, REACTIONS, pairKey } from '../content/elements.ts';
import { BRANDED, brandText, ENEMIES, FIGHTS, specialText, specialWord, traitBrief, traitText } from '../content/enemies.ts';
import { HEROES } from '../content/heroes.ts';
import * as C from '../core/combat.ts';
import { finishCombat, setCombat } from '../core/run.ts';
import type { CardInst, Element as Mark, EnemyDef } from '../core/types.ts';
import { FIELD, SCENES, TIMING } from '../art/settings.ts';
import { Battlefield, type Spot } from '../fx/battlefield.ts';
import { sfx } from '../fx/sound.ts';
import type { Command, Device } from '../input/input.ts';
import { calm } from '../settings.ts';
import { hasArt } from './assets.ts';
import { actions, cardClass, cardFace, cardLabel, cardShown, explain } from './card.ts';
import { h, wait } from './dom.ts';
import { actionCount, actionDots, chainLinks, HealthBar, intentFace, ruleLines, notices, reactionPanel, traitList, type NoticeView } from './hud.ts';
import { glyph, icon } from './icons.ts';

const thawedText = (f: C.Foe) => `${ENEMIES[f.enemy]!.kind === 'boss' ? 'Too strong to be stopped.' : 'It was frozen once, and knows better now.'} Freeze halves its attack instead. A second Freeze in the same turn takes off a quarter.`;

const EVERY: Record<number, string> = { 2: 'second', 3: 'third' };
const briefs = (d: EnemyDef) => d.traits.map(t => ({ name: t.name, text: traitBrief(t) }));

type Zone = 'hand' | 'top' | 'side';
/** What the player asked for while a card was still resolving. */
type Queued = { c: Command } | { uid: number; slot?: number };
/** A card in the player's hand (the real one): being dragged, or clicked and waiting for a target. */
type Held = { uid: number; drag: boolean };
/** Fights the practice duel, and stands in for a hero without art yet. */
const EXILE = { art: 'exile', name: 'Exile' };
const heroOf = ({ hero }: C.Combat) => (hero ? { art: hasArt(`fighters/${hero}/idle`) ? hero : EXILE.art, name: HEROES[hero]!.name } : EXILE);
/** Plays remembered while a card resolves: a whole hand. */
const AHEAD = 6;
/** How far the pointer moves before a press becomes a drag, in pixels. */
const DRAG_FROM = 7;

/** One enemy on screen: its place on the battlefield plus the pieces around it. Its slot never changes during a fight. */
interface Unit extends Spot { bar: HealthBar; intent: HTMLElement; traits: HTMLElement; preview: HTMLElement }

export class Battle implements View {
  readonly kind = 'combat';
  readonly scene: string;
  readonly el: HTMLElement;
  private app: App;
  private s: C.Combat;
  private busy: '' | 'card' | 'enemy' = '';
  private queue: Queued[] = [];
  private held: Held | null = null;
  private press: { uid: number; x: number; y: number } | null = null;
  private at = { x: 0, y: 0 };
  /** True just after a drag, so its last mouse-up does not also count as a click. */
  private swallow = false;
  private off = new AbortController();
  private line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private zone: Zone = 'hand';
  /** Highlighted card, or -1. `last` remembers it while focus is elsewhere. */
  private sel = -1;
  private last = 0;
  private slot = 0;
  private gone = false;
  private sayTimer = 0;
  private guideTimer = 0;
  private restTimer = 0;
  /** The element that broke each link of the chain, for the eye only: after a reload the links are plain gold. */
  private hues: Mark[] = [];
  /** Ends the wait after the last blow. Set once the fall has been seen. */
  private skip: (() => void) | null = null;
  private speechTimer = 0;
  private pinned = false;
  private buttons = new Map<number, HTMLButtonElement>();
  private field: Battlefield;
  private units: Unit[];
  private player: HealthBar;
  /** The hero's own meter and chain, shown under the health bar like an enemy's traits, and an element left on them below that. */
  private meter = h('button.meter', { onclick: () => this.describeHero() });
  private chain = h('button.chain', { onclick: () => { if (C.finisherReady(this.s)) this.request({ c: 'finish' }); else this.describeHero(); } });
  private own = h('div.traits.own', { style: `--x:${FIELD.hero.x}%;--bar:20cqw` }, this.meter, this.chain);
  private status = h('div.traits.own.under', { style: `--x:${FIELD.hero.x}%;--bar:20cqw` });
  /** What somebody says out loud. */
  private line_ = h('p.spoken', { role: 'status' });
  private ui: Record<'arena' | 'defense' | 'shield' | 'matrix' | 'feedback' | 'info' | 'count' | 'dots' | 'deck' | 'hand' | 'notes' | 'turn' | 'end' | 'discard', HTMLElement>;

  /** The last argument lets the art playground try other scenery and heroes. */
  constructor(app: App, combat: C.Combat, { scene = SCENES.battles[app.run?.act ?? 0]!, hero = heroOf(combat) } = {}) {
    this.app = app;
    this.s = combat;
    this.scene = scene;
    this.player = new HealthBar('#player', hero.name.toUpperCase());
    this.field = new Battlefield(hero, FIGHTS[combat.fight]!.enemies.map(id => id === 'heron-duel' ? { art: 'drowned-bride', name: 'Drowned Bride' } : ENEMIES[id]!));
    this.units = this.field.spots.map(spot => {
      const { slot, name } = spot;
      const u = { ...spot, bar: new HealthBar('.enemy', name.toUpperCase()), traits: h('div.traits'), preview: h('div.preview'), intent: h('button.intent', { onclick: () => this.describeEnemy(slot) }) };
      spot.el.append(h('div.grab', { onclick: () => this.aim(slot) }), u.intent, u.bar.el, u.traits, u.preview);
      return u;
    });
    const ui = (this.ui = {
      arena: this.field.el,
      defense: h('div#defense'), shield: h('div#shield'),
      matrix: h('div#matrix', { hidden: true, onpointerenter: () => clearTimeout(this.guideTimer), onpointerleave: () => this.leaveGuide() }),
      feedback: h('div#feedback', { role: 'status' }),
      info: h('div#info'),
      count: h('div#count'), dots: h('div#dots'),
      deck: h('button#deck', { onclick: () => this.pile('Draw pile · Unordered', [...this.s.pile].sort((a, b) => a.id.localeCompare(b.id))) }),
      hand: h('div#hand'),
      notes: h('div#notes'), turn: h('p#turn'),
      end: h('button#end', { onclick: () => this.request({ c: 'end' }) }, 'End turn'),
      discard: h('button#discard', { onclick: () => this.pile('Discard pile', this.s.used) }),
    });
    ui.defense.append(ui.shield);
    ui.arena.append(ui.defense, ui.matrix, this.player.el, this.own, this.status, ui.feedback, this.line_);
    this.el = h('div.battle', null, ui.arena, ui.info,
      h('article', null, h('aside', null, ui.count, ui.dots, ui.deck), ui.hand, h('aside', null, ui.notes, ui.turn, ui.end, ui.discard)));
    if (app.run?.mode === 'duel') this.el.classList.add('duel');
    this.el.addEventListener('pointerdown', e => { if (!(e.target as Element).closest('#matrix,.affinity')) this.dismiss(); }, true);
    this.line.classList.add('aimline');
    this.line.innerHTML = '<path/><path/>';
    this.el.append(this.line);
    // With a card in hand, the next click anywhere either plays it or puts it back.
    this.el.addEventListener('click', e => {
      if (this.swallow) { e.stopPropagation(); return; }
      if (this.skip) { e.stopPropagation(); return this.skip(); }
      if (!this.held || (e.target as Element).closest('#hand .card')) return;
      e.stopPropagation();
      this.at = { x: e.clientX, y: e.clientY };
      this.drop();
    }, true);
    this.el.addEventListener('contextmenu', e => { if (this.held) { e.preventDefault(); e.stopPropagation(); this.putBack(); } }, true);
    const on = { signal: this.off.signal };
    window.addEventListener('pointermove', e => this.follow(e.clientX, e.clientY), on);
    window.addEventListener('pointerup', () => {
      this.press = null;
      if (!this.held?.drag) return;
      this.swallow = true; setTimeout(() => (this.swallow = false));
      // Let go over the card itself: a click with a shaky hand, so it stays picked up.
      const r = this.buttons.get(this.held.uid)!.getBoundingClientRect(), { x, y } = this.at;
      if (x > r.left && x < r.right && y > r.top && y < r.bottom) this.held.drag = false; else this.drop();
    }, on);
    window.addEventListener('pointercancel', () => { this.press = null; if (this.held?.drag) this.putBack(); }, on);
  }

  start() {
    this.resize();
    this.render(true);
    this.field.start();
    const tint = C.foes(this.s).map(f => ENEMIES[f.enemy]!.tint).find(t => t !== undefined);
    if (tint !== undefined) this.field.tint(tint);
    if (this.s.over) void this.finish();
    else if (this.s.turn === 1 && !this.s.played.length) this.intro();
  }
  dispose() { this.gone = true; this.off.abort(); this.field.stop(); clearTimeout(this.sayTimer); clearTimeout(this.guideTimer); clearTimeout(this.speechTimer); clearTimeout(this.restTimer); }
  resize() { this.field.fit(); }
  /** Foreground scenery goes in here, in front of the fighters and behind the health bars. */
  get sceneFront() { return this.field.el; }

  help(d: Device) {
    const two = !!this.s.other, blow = C.finisherReady(this.s) ? C.finisher(this.s)!.name : '';
    return d === 'pad' ? `D-pad  Move    A  Play    B  Inspect    X  Keep    ${two ? 'LB  Switch target    ' : ''}${blow ? `RT  ${blow}    ` : ''}Y  Reactions    RB  End turn    Start  Menu`
      : d === 'key' ? `Arrows  Move    Z  Play    X  Inspect    H  Keep    ${two ? 'Q  Switch target    ' : ''}${blow ? `C  ${blow}    ` : ''}R  Reactions    Enter  End turn    Esc  Menu`
      : `Drag to an enemy, or click both  Play    Right-click  Inspect    Shift-click  Keep    ${blow ? `C  ${blow}    ` : ''}R  Reactions    Enter  End turn`;
  }

  /** Fights won in the player's first ever run. There the hero's rule comes first and the finisher only in the second fight, so there is less to take in at once. */
  private get lesson() { const { run, meta } = this.app; return run?.mode === 'run' && !meta.runs ? run.tally.fights : Infinity; }
  /** The very first fight says nothing about the finisher until it is ready. */
  private get plain() { return !this.lesson && !C.finisherReady(this.s); }

  private intro() {
    const { run } = this.app, { lesson } = this, hero = this.s.hero && ((run?.act === 0 && run.path.length === 1) || lesson === 1) ? HEROES[this.s.hero]! : null;
    // Enemies you have beaten before don't need explaining again.
    const met = this.app.meta.seen.enemies, foes = this.units.map(u => ENEMIES[C.foes(this.s)[u.slot]!.enemy]!), rules = foes.every(d => met[d.id]) ? [] : foes.flatMap(briefs);
    // The first fight of a run also explains the hero, and a flooded one the tide.
    if (hero) rules.unshift(...(lesson === 1 ? [] : [{ name: hero.rule.name, text: hero.rule.brief }]), ...(lesson ? [{ name: hero.finisher.meter, text: hero.finisher.brief }] : []));
    if (this.s.tide) rules.push({ name: this.s.tide.name, text: `Leaves ${ELEMENTS[this.s.tide.mark]} on everyone after every ${EVERY[this.s.tide.every] ?? `${this.s.tide.every}th`} turn` });
    const words = foes.map(d => d.lines?.open).find(Boolean);
    if (words) this.speak(words, 0);
    this.explain(rules);
  }
  /** The rules of this fight, a line each, in the sky above the hero. They stay for a turn. What two enemies have in common is said once. */
  private explain(rules: { name: string; text: string }[]) {
    this.el.querySelector('#intro')?.remove();
    const list = rules.filter((r, i) => rules.findIndex(x => x.name === r.name && x.text === r.text) === i);
    if (!list.length) return;
    const box = h('div#intro', { html: ruleLines(list) });
    this.ui.arena.append(box);
    if (!calm()) [...box.children].forEach((p, i) => p.animate([{ opacity: 0, translate: '-1cqw 0' }, { opacity: 1, translate: '0 0' }], { duration: TIMING.cardDrawn, delay: i * TIMING.cardGap * 2, fill: 'backwards' }));
  }
  /** The first card is played, or the turn ends. */
  private begun() { this.speak(''); }
  /** Shows a line somebody says, for a while or until the first card (0). Nothing clears it. */
  private speak(text: string, ms = TIMING.speech) {
    clearTimeout(this.speechTimer);
    this.line_.textContent = text && `“${text}”`;
    if (!text) return;
    if (!calm()) this.line_.animate([{ opacity: 0 }, { opacity: 1 }], TIMING.message / 2);
    if (ms) this.speechTimer = window.setTimeout(() => (this.line_.textContent = ''), ms);
  }

  private unit(slot: number) { return this.units[slot]!; }
  private grow = (el: HTMLElement) => { if (!calm()) el.animate([{ scale: 1.25, filter: 'brightness(1.7)' }, { scale: 1 }], 340); };
  /** Every card and preview uses the enemy you aim at. */
  private aim(slot: number) {
    const next = C.aim(this.s, slot);
    if (this.busy || next === this.s) return;
    this.s = next;
    this.app.save(setCombat(this.app.run!, next));
    sfx.move();
    this.hud();
    this.focus();
  }

  // ---------------------------------------------------------------- drawing

  private get canAct() { return this.s.hand.some(c => C.affordable(this.s, c)); }

  private hud(s = this.s, resolving = false) {
    this.dismiss();
    this.foresee();
    const { player } = this, f = C.forecast(s), loss = resolving ? 0 : Math.min(f.lost, s.hp);
    const powers = CARD_LIST.flatMap(c => { const n = c.power ? C.count(s, c.power) : 0; return n ? [c.name + (n > 1 ? ` ×${n}` : '')] : []; });
    player.set(s.hp, s.maxHp, powers.join(' · '));
    player.warn(s.hp, loss);
    this.flag();
    const hero = s.hero ? HEROES[s.hero]! : null, had = Number(this.own.dataset.meter ?? 0), broken = Number(this.own.dataset.chain ?? 0);
    this.own.hidden = !hero;
    if (hero) {
      const { rule, finisher } = hero, ready = C.finisherReady(s), { grow } = this;
      this.meter.innerHTML = `${rule.name} ${s.meter || ''}<span>${rule.text}</span>`;
      this.meter.classList.toggle('hot', s.meter > 0);
      this.chain.innerHTML = (ready ? `${finisher.name} ${icon('attack')}${C.finisherDamage(s)}` : `${finisher.meter} ${chainLinks(s.chain, finisher.links, this.hues)}`) + `<span><b>${finisher.name}</b><br>${finisher.text}</span>`;
      this.chain.setAttribute('aria-label', ready ? `${finisher.name}: ${C.finisherDamage(s)} damage to every enemy` : `${finisher.meter}: ${s.chain} of ${finisher.links} links broken`);
      this.chain.classList.toggle('ready', ready);
      this.chain.hidden = this.plain;
      if (s.meter > had) grow(this.meter);
      if (s.chain > broken) { if (ready) { this.say(`${finisher.name} is ready · ${{ mouse: 'Click it', key: 'Press C', pad: 'Press RT' }[this.app.device_]}, it is free`); sfx.upgrade(); } }
      Object.assign(this.own.dataset, { meter: s.meter, chain: s.chain });
    }
    const marked = this.status.childElementCount > 0;
    this.status.innerHTML = s.brand === null ? '' : traitList([{ name: `${glyph(s.brand)}You take +${BRANDED}`, note: '', text: brandText(s.brand), hot: true }]);
    if (s.brand !== null && !marked && !calm()) this.status.animate([{ scale: 1.2, filter: 'brightness(1.7)' }, { scale: 1 }], 340);

    const alive = C.foes(s);
    for (const u of this.units) {
      const x = alive.find(y => y.slot === u.slot && (y.foe || alive.length === 1));
      u.el.classList.toggle('down', !x);
      u.el.classList.toggle('aimed', !!x && alive.length > 1 && s.slot === u.slot);
      if (!x) { u.bar.set(0); continue; }
      u.bar.el.classList.toggle('halves', !!C.trait(x, 'second'));
      u.bar.set(x.foe, x.foeMax, [x.armour ? `${x.armour} armour` : '', x.burn ? `Burns ${x.burn} turn${x.burn > 1 ? 's' : ''}` : '', x.magma ? `Magma ${x.magma}` : ''].filter(Boolean).join(' · '));
      const lost = alive.length > 1 ? `Both attacks together: you will lose ${f.lost} HP.` : `You will lose ${f.lost} HP.`;
      u.intent.innerHTML = intentFace({ frozen: x.frozen, attack: C.blow(s, x.atk), guard: x.guard, extra: specialText(C.special(s, x)), word: specialWord(C.special(s, x)), lost, next: C.blow(s, C.nextAttack(s, x)) });
      if (x.mark !== null) u.intent.append(h('div.affinity', { role: 'img', 'aria-label': ELEMENTS[x.mark], html: glyph(x.mark),
        onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') this.reactions(this.pinned, u.slot); },
        onpointerleave: () => this.leaveGuide(),
        onclick: (e: Event) => { e.stopPropagation(); if (this.pinned) this.dismiss(); else this.reactions(true, u.slot); } }));
      u.traits.innerHTML = traitList(ENEMIES[x.enemy]!.traits.map(t => {
        const wait = t.t === 'fuse' ? t.turns - ((s.turn - 1) % t.turns) - 1 : 0, now = C.shifted(x, s.turn);
        const note = t.t === 'toll' && x.toll !== null ? glyph(x.toll)
          : t.t === 'remark' ? `next ${glyph(t.cycle[(s.turn - 1) % t.cycle.length]!)}`
          : t.t === 'resist' || t.t === 'weak' ? glyph(t.element) : t.t === 'shell' ? `max ${t.cap}` : t.t === 'thorns' ? t.damage
          : t.t === 'fuse' ? (wait ? `in ${wait}` : 'now') : t.t === 'shift' && now !== null ? `½ ${glyph(now)}`
          : t.t === 'crack' && s.reactions ? `+${t.damage * s.reactions}` : t.t === 'mend' ? `+${t.heal}` : t.t === 'guard' ? '½'
          : t.t === 'pierce' ? t.attack : t.t === 'grudge' && x.might ? `+${x.might}` : t.t === 'rebirth' && x.reborn ? '· used' : t.t === 'brand' ? glyph(t.element) : t.t === 'second' ? (x.foe <= x.foeMax / 2 ? 'at turn end' : 'at half') : '';
        const hot = (t.t === 'enrage' && x.enraged) || (t.t === 'veil' && !s.played.length) || (t.t === 'fuse' && !wait) || (t.t === 'crack' && s.reactions) || (t.t === 'mourn' && alive.length === 1) || (t.t === 'second' && x.foe <= x.foeMax / 2);
        return { name: t.name, note: String(note), text: traitText(t, ENEMIES[x.enemy]!.kind), hot: !!hot };
      }).concat(x.thawed && !x.frozen ? [{ name: 'Can’t be frozen', note: '', text: thawedText(x), hot: false }] : []));
    }

    if (s.relics.includes('storm-glass')) this.app.tally('storm-glass', `${s.totalReactions % 3}/3`);
    const each = s.actions + C.count(s, 'storm'), rest = C.resting(s).map(k => REACTIONS[k]!.name), wave = C.waveIn(s);
    this.ui.count.innerHTML = actionCount(s.left);
    const shown = this.ui.dots.dataset.left === undefined ? s.left : Number(this.ui.dots.dataset.left);
    this.ui.dots.innerHTML = actionDots(s.left, each);
    this.ui.dots.dataset.left = String(s.left);
    // Each action flares up as it is spent or won.
    if (!calm()) for (let i = Math.min(shown, s.left); i < Math.max(shown, s.left); i++) this.ui.dots.children[i]?.animate([{ scale: 1.9, filter: 'brightness(2)' }, { scale: 1 }], 280);
    const notes: NoticeView[] = [];
    if (s.tide && wave !== null) notes.push({ element: s.tide.mark, text: wave ? `${s.tide.name} ${wave === 1 ? 'next turn' : `in ${wave} turns`}` : `${s.tide.name} after this turn` });
    if (rest.length) notes.push({ element: null, text: 'Resting until next turn:' }, { element: null, text: `${rest.slice(0, 2).join(', ')}${rest.length > 2 ? ',' : ''}` });
    if (rest.length > 2) notes.push({ element: null, text: rest.length > 4 ? `${rest[2]}, ${rest.length - 3} more` : rest.slice(2).join(', ') });
    this.ui.notes.innerHTML = notices(notes);
    this.ui.turn.textContent = `TURN ${String(s.turn).padStart(2, '0')}`;
    this.ui.deck.textContent = `Draw · ${s.pile.length}`;
    this.ui.discard.textContent = `Discard · ${s.used.length}`;
    (this.ui.end as HTMLButtonElement).disabled = this.busy === 'enemy' || !!s.over;

    const { defense, shield } = this.ui;
    if (Number(shield.textContent) < s.shield && !calm()) shield.animate([{ scale: 1.4, filter: 'brightness(1.6)' }, { scale: 1 }], 340);
    defense.hidden = !s.shield; player.el.classList.toggle('blocked', s.shield > 0);
    defense.setAttribute('aria-label', `${s.shield} Block`);
    this.field.ward(s.shield, f.raw ? Math.min(1, f.block / f.raw) : 1);
    shield.textContent = String(s.shield);
    defense.dataset.help = `${f.raw} attack · ${f.raw - f.lost} blocked · ${f.lost} damage. ${C.count(s, 'bedrock') ? 'Unused Block stays.' : 'Block expires at turn end.'}`;
    const spent = !this.canAct;
    this.ui.end.classList.toggle('done', spent); this.ui.hand.classList.toggle('spent', spent);
  }

  private render(deal = false) {
    this.hud();
    this.app.refreshHelp();
    this.layout(deal);
    if (this.app.device_ !== 'mouse') {
      if (!this.canAct) { this.zone = 'side'; this.slot = 1; }
      else if (deal || this.zone === 'side') { this.zone = 'hand'; if (deal) this.last = 0; }
    }
    this.focus();
  }

  /** Keeps each card's own element, so the rest of the hand slides instead of jumping. */
  private layout(deal: boolean) {
    this.ui.hand.classList.toggle('crowded', this.s.hand.length > 7);
    const { hand } = this.s, box = this.ui.hand, before = new Map([...this.buttons].map(([uid, b]) => [uid, b.offsetLeft]));
    for (const [uid, b] of this.buttons) if (!hand.some(c => c.uid === uid)) { b.remove(); this.buttons.delete(uid); }
    let fresh = 0, drawn = 0;
    hand.forEach((card, j) => {
      let b = this.buttons.get(card.uid);
      const isNew = !b;
      if (isNew) drawn++;
      if (!b) this.buttons.set(card.uid, (b = this.makeCard(card)));
      const u = (j - (hand.length - 1) / 2) * Math.min(1, 5 / Math.max(1, hand.length - 1));
      b.style.setProperty('--angle', `${u * 3.7}deg`);
      b.style.setProperty('--lift', `${u * u * 0.31}cqw`);
      const width = b.classList.contains('illustrated') ? 8.45 : 10.95;
      const gap = Math.min(.48, (70 - hand.length * width) / Math.max(1, hand.length - 1));
      b.style.marginLeft = j ? `${gap}cqw` : '0';
      b.classList.toggle('kept', this.s.kept === card.uid);
      b.classList.toggle('dear', !C.affordable(this.s, card));
      b.classList.toggle('queued', this.queue.some(q => 'uid' in q && q.uid === card.uid));
      if (box.children[j] !== b) box.insertBefore(b, box.children[j] ?? null);
      if (isNew && !calm()) b.animate([{ translate: '-9cqw 6cqw', opacity: 0, rotate: '-12deg' }, { translate: '0 0', opacity: 1, rotate: '0deg' }], { duration: TIMING.cardDrawn, delay: TIMING.cardGap * (deal ? j : fresh++), fill: 'backwards', easing: 'ease-out' });
    });
    sfx.draw(drawn);
    this.flag();
    if (!calm()) for (const [uid, b] of this.buttons) {
      const dx = (before.get(uid) ?? b.offsetLeft) - b.offsetLeft;
      if (dx) b.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: TIMING.cardSlide, easing: 'ease-out' });
    }
  }
  /** Names the reaction over every card that would set one off on the enemy you are aiming at, and marks the cards that would wash you clean. */
  private flag() {
    for (const card of this.s.hand) {
      const button = this.buttons.get(card.uid), tag = button?.querySelector('.reacts'), clean = button?.querySelector('.washes');
      if (!tag || !clean) continue;
      const on = this.s.over ? null : C.wouldReact(this.s, card), r = this.s.over ? null : C.resolve(this.s, card), wash = this.s.brand !== null && r?.wash;
      const links = r && !this.plain ? '<b class="broken"></b>'.repeat(C.breaks(this.s, r)) : '';
      clean.innerHTML = wash ? `Washes off ${glyph(this.s.brand!)}` : '';
      tag.innerHTML = on || links ? `<i class="${on?.spent ? 'spent' : on?.weak ? 'weak' : ''}">${on ? glyph(on.mark) + on.name + (on.weak ? ' ½' : '') : ''}${links}</i>` : '';
    }
  }
  private makeCard(card: CardInst) {
    const at = () => this.s.hand.findIndex(c => c.uid === card.uid);
    return h<HTMLButtonElement>('button', {
      class: cardClass(card), html: cardFace(card), 'aria-label': cardLabel(card), tabindex: -1,
      onpointerdown: (e: PointerEvent) => { if (e.button === 0 && e.isPrimary && !e.shiftKey) this.press = { uid: card.uid, x: e.clientX, y: e.clientY }; },
      onpointerenter: (e: PointerEvent) => { if (!this.held && this.app.device_ === 'mouse' && e.pointerType === 'mouse') { this.dismiss(); this.select(at()); if (!this.busy) sfx.hover(); } },
      onpointerleave: () => { if (!this.held && this.app.device_ === 'mouse' && this.sel === at()) this.select(-1); },
      onclick: (e: PointerEvent) => {
        if (e.shiftKey) this.keep(at());
        else if (!this.busy && e.pointerType === 'touch') this.inspect(at());
        else if (this.held?.uid === card.uid) this.putBack();
        else this.pickUp(card.uid, false);
      },
      oncontextmenu: (e: Event) => { e.preventDefault(); this.inspect(at()); },
    }, h('span.reacts'), h('span.washes'));
  }

  // ---------------------------------------------------------------- mouse and touch: drag a card, or click it and then a target

  /** Cards that hit everyone, or do nothing, only need to leave the hand. */
  private untargeted(uid: number) { const c = this.s.hand.find(x => x.uid === uid); return !!c && (stats(c).sweep || stats(c).inert); }
  /** The enemy under the pointer. The areas are generous on purpose. */
  private under(): number | null {
    const a = this.ui.arena.getBoundingClientRect(), x = ((this.at.x - a.left) / a.width) * 100, y = ((this.at.y - a.top) / a.height) * 100;
    if (y < 14 || y > 88) return null;
    const reach = this.units.length > 1 ? 13.5 : 23, near = C.foes(this.s).filter(f => Math.abs(this.unit(f.slot).x - x) < reach);
    return near[0]?.slot ?? null;
  }
  private get overArena() { const a = this.ui.arena.getBoundingClientRect(); return this.at.y > a.top && this.at.y < a.top + a.height * 0.84 && this.at.x > a.left && this.at.x < a.right; }

  private pickUp(uid: number, drag: boolean) {
    const card = this.s.hand.find(c => c.uid === uid);
    if (!card || this.s.over || this.busy === 'enemy' || this.app.modalOpen) return;
    if (this.held) this.putBack();
    if (!C.affordable(this.s, card)) return this.refuse(card);
    this.held = { uid, drag };
    this.buttons.get(uid)?.classList.add('armed');
    this.el.classList.add('holding');
    sfx.move();
    this.select(this.s.hand.indexOf(card));
    this.track();
  }
  private follow(x: number, y: number) {
    this.at = { x, y };
    const p = this.press;
    if (p && !this.held?.drag && Math.hypot(x - p.x, y - p.y) > DRAG_FROM) { this.press = null; this.pickUp(p.uid, true); }
    if (this.held) this.track();
  }
  /** Draws the arrow from the held card to the pointer, and aims at whoever is under it. */
  private track() {
    const { held } = this, b = held && this.buttons.get(held.uid);
    if (!held || !b) return;
    const all = this.untargeted(held.uid), slot = this.under(), ready = all ? this.overArena : slot !== null;
    if (!all && slot !== null && !this.busy && C.aim(this.s, slot) !== this.s) { this.s = C.aim(this.s, slot); this.hud(); this.hint(); }
    for (const u of this.units) u.el.classList.toggle('over', all ? ready : u.slot === slot);
    const box = this.ui.hand.getBoundingClientRect(), x = box.left + b.offsetLeft + b.offsetWidth / 2, y = box.top + b.offsetTop + b.offsetHeight / 2;
    const o = this.el.getBoundingClientRect(), x0 = x - o.left, y0 = y - o.top - b.offsetHeight * 0.87, x1 = this.at.x - o.left, y1 = this.at.y - o.top;
    this.line.classList.toggle('ready', ready);
    // Curves up out of the card, then bends to the pointer. The head points along the end of the curve.
    const cx = x0 + (x1 - x0) * 0.12, cy = Math.min(y0, y1) - Math.abs(x1 - x0) * 0.16, a = Math.atan2(y1 - cy, x1 - cx), size = o.width * 0.02;
    const tip = (turn: number, far: number) => `${x1 - Math.cos(a + turn) * far} ${y1 - Math.sin(a + turn) * far}`, [curve, head] = this.line.children;
    curve!.setAttribute('d', `M${x0} ${y0}Q${cx} ${cy} ${tip(0, size * 0.7)}`);
    head!.setAttribute('d', `M${x1} ${y1}L${tip(0.45, size)}L${tip(0, size * 0.7)}L${tip(-0.45, size)}Z`);
  }
  private drop() {
    const { held } = this;
    if (!held) return;
    const slot = this.under();
    if (this.untargeted(held.uid) ? !this.overArena : slot === null) return this.putBack();
    this.letGo();
    // A card that hits everyone never changes who you aim at.
    this.request({ uid: held.uid, slot: this.untargeted(held.uid) ? undefined : slot ?? undefined });
  }
  private letGo() {
    const b = this.held && this.buttons.get(this.held.uid);
    this.held = null;
    b?.classList.remove('armed');
    this.el.classList.remove('holding');
    for (const u of this.units) u.el.classList.remove('over');
  }
  private putBack() { this.letGo(); this.select(-1); }
  private refuse(card: CardInst) {
    sfx.deny(); this.say(this.s.left ? `Needs ${actions(stats(card).cost)}` : 'No actions left');
    this.ui.count.animate([{ translate: '-.4cqw 0' }, { translate: '.4cqw 0' }, { translate: '0 0' }], 140);
  }

  private select(j: number) {
    this.sel = j;
    const uid = this.s.hand[j]?.uid;
    for (const [id, b] of this.buttons) b.classList.toggle('focus', id === uid);
    this.hint();
  }
  /** Puts the highlight where the keyboard or controller is. */
  focus() {
    this.app.clearFocus();
    if (this.held) { if (this.app.modalOpen) this.putBack(); else { this.select(this.s.hand.findIndex(c => c.uid === this.held!.uid)); this.track(); return; } }
    if (this.app.device_ === 'mouse' || this.app.modalOpen) { if (this.sel >= this.s.hand.length || this.app.modalOpen) this.select(-1); else this.hint(); return; }
    if (this.busy) return;
    if (this.zone === 'hand') { this.last = Math.max(0, Math.min(this.last, this.s.hand.length - 1)); this.select(this.last); return; }
    this.select(-1);
    const list = this.targets();
    this.slot = (this.slot + list.length) % list.length;
    list[this.slot]!.classList.add('nav-on');
  }
  private targets(): HTMLElement[] {
    return this.zone === 'top' ? [...(this.s.hero ? [this.chain] : []), ...C.foes(this.s).map(f => this.unit(f.slot).intent), ...this.app.headerButtons()] : [this.ui.deck, this.ui.end, this.ui.discard];
  }

  private outcome(r?: C.Outcome) {
    const f = C.forecast(this.s, r);
    return f.lost >= this.s.hp ? `<span class="warn">${f.lost} incoming, deadly</span>` : f.lost ? `${f.lost} incoming` : f.attacks ? 'Fully blocked' : 'No hit';
  }
  /** The line at the top: what the highlighted card would do, or what to do next. */
  private hint() {
    if (this.busy || this.s.over) return;
    const { info } = this.ui, { s } = this, card = s.hand[this.sel], two = !!s.other, aimed = this.unit(s.slot).name, dots = [...this.ui.dots.children];
    const cost = card ? stats(card).cost : 0;
    dots.forEach((d, i) => d.classList.toggle('spend', !!card && cost <= s.left && i < s.left && i >= s.left - cost));
    info.classList.toggle('peek', !!card);
    const would = card && cost <= s.left ? C.resolve(s, card) : undefined;
    this.foresee(would);
    this.player.warn(s.hp, Math.min(C.forecast(s, would).lost, s.hp));
    if (!card) {
      const kept = s.hand.find(c => c.uid === s.kept);
      if (!this.canAct) info.textContent = kept ? `${cardName(kept)} kept · End turn` : `${s.left ? 'Nothing left to play' : 'No actions left'} · End turn, or keep a card for the next one`;
      else if (two) info.innerHTML = `${actions(s.left)} · Aiming at ${aimed}<div class="detail">${{ mouse: 'Drag a card to either enemy', key: 'Q to switch', pad: 'LB to switch' }[this.app.device_]}</div>`;
      // A pointer for the first fight only.
      else info.innerHTML = s.mark === null || (this.app.run?.path.length ?? 0) > 1 ? ''
        : `${glyph(s.mark)} ${ELEMENTS[s.mark]} applied · ${this.app.device_ === 'mouse' ? 'Hover its icon for combos' : this.app.device_ === 'pad' ? 'Y  Reactions' : 'R  Reactions'}`;
      return;
    }
    // A card you cannot pay for must not promise its Block: what counts then is the turn as it stands.
    const r = C.resolve(s, card), f = C.forecast(s, would), links = this.plain ? 0 : C.breaks(s, r), stopped = r.damage - r.hurt, shell = C.trait(s, 'shell');
    const note = r.locked ? `${r.text}　` : r.k ? `${r.text}　` : '';
    if (!would) {
      info.innerHTML = `<strong>${cardName(card)}</strong><span class="warn">${s.left ? `Needs ${actions(cost)}, you have ${s.left}` : 'No actions left'}</span><div class="detail">If you end the turn　<span class="end">${this.outcome()}</span></div>`;
      return;
    }
    const hush = !s.played.length && !r.inert ? C.trait(s, 'veil') : undefined, wall = s.other && r.damage ? C.trait(s.other, 'guard') : undefined;
    const side = r.side?.hit ? r.side : null, back = r.thorns + (r.side?.thorns ?? 0);
    info.innerHTML = `${two && !side ? `<small>${aimed}</small>　` : ''}<strong>${cardName(card)}</strong>${s.mark === null || r.inert ? '' : `${glyph(s.mark)} + `}${r.inert ? '' : glyph(r.element)} ${r.name}${r.weak ? ' ½' : ''}　${side ? `${r.hurt} + ${side.hurt}` : r.hurt} damage${stopped && !side ? ` · Armour stops ${stopped}` : ''}${r.draw ? ` · Draw ${r.draw}` : ''}`
      + `<div class="detail">${links ? `<b class="gold">Breaks ${links > 1 ? `${links} links` : 'a link'}</b>　` : ''}${r.spends && s.meter ? `Spends ${s.meter} ${HEROES[s.hero!]!.rule.name}　` : ''}${shell && r.damage === shell.cap && (!r.k || r.k === 'same') ? `<span class="warn">${shell.name}: at most ${shell.cap}</span>　` : ''}${hush ? `<span class="warn">${hush.name}: no damage</span>　` : ''}${side?.k ? `${side.name}${side.weak ? ' ½' : ''} on ${this.unit(s.other!.slot).name}　` : ''}${wall ? `<span class="warn">${wall.name}: half damage</span>　` : ''}${side ? '' : note}${back ? `<span class="warn">${back} back</span>　` : ''}${r.wash ? `<span class="whole">${glyph(s.brand!)}washed off</span>　` : ''}<span class="pred">${s.shield} → ${f.block} Block</span>　<span class="end">${this.outcome(r)}</span></div>`;
  }
  /** Shows on each enemy's health bar what the highlighted card would take. */
  private foresee(r?: C.Outcome) {
    for (const u of this.units) { u.preview.textContent = ''; u.bar.threaten(0, 0); }
    if (r) for (const f of C.foes(this.s)) {
      const u = this.unit(f.slot), x = f.slot === this.s.slot ? r : r.side, n = Math.min(f.foe, x?.hurt ?? 0);
      u.bar.threaten(f.foe, n);
      u.preview.textContent = n && this.s.other ? (n === f.foe ? 'Defeats it' : `−${n}`) : '';
    }
  }
  private say(text: string) {
    clearTimeout(this.sayTimer);
    this.ui.feedback.textContent = text;
    this.sayTimer = window.setTimeout(() => (this.ui.feedback.textContent = ''), TIMING.message);
  }

  // ---------------------------------------------------------------- reactions panel

  private dismiss() { clearTimeout(this.guideTimer); this.pinned = false; this.ui.matrix.hidden = true; }
  private leaveGuide() { if (!this.pinned) this.guideTimer = window.setTimeout(() => this.dismiss(), 210); }
  private reactions(pin: boolean, slot = this.s.slot) {
    const { s } = this, { mark = null, thawed = false } = C.foes(s).find(f => f.slot === slot) ?? {};
    if (mark === null || this.busy || s.over || this.app.modalOpen) return;
    clearTimeout(this.guideTimer);
    this.pinned = pin;
    // In a pair, the panel opens beside the enemy it is about, never over it.
    this.ui.matrix.classList.toggle('left', this.units.length > 1 && !slot);
    this.ui.matrix.innerHTML = reactionPanel(mark, ALL.map(element => {
      const k = pairKey(mark, element), { name, text, weak } = REACTIONS[k] ?? { name: 'Resonance', text: `Add ${s.relics.includes('saints-knuckle') ? 10 : 5} damage.` };
      return { element, name, text: element !== mark && C.strength(s, k) === 0.5 ? (k === '02' && thawed ? REACTIONS['24']!.weak : weak) : k === '02' && thawed ? 'Halve the attack.' : k === '14' ? C.burnText(s) : text, left: element === mark ? 1 : C.strength(s, k), inHand: s.hand.some(c => stats(c).element === element) };
    }));
    this.ui.matrix.hidden = false;
  }

  // ---------------------------------------------------------------- playing

  /** Saves at once, before any animation, so closing the game never loses or repeats an action. */
  private commit(steps: C.Step[]) { this.app.save(setCombat(this.app.run!, steps.at(-1)!.s, steps)); }

  private request(q: Queued) {
    if (this.s.over || this.app.modalOpen) return;
    // Presses made while a card resolves are remembered, and those cards play faster. Never during the enemy's turn.
    if (this.busy) {
      if (this.busy !== 'card' || this.queue.length >= AHEAD) return;
      this.queue.push(q);
      if ('uid' in q) this.buttons.get(q.uid)?.classList.add('queued');
      return;
    }
    if ('uid' in q) void this.play(q.uid, q.slot); else this.act(q.c);
  }
  private drain() {
    if (this.app.modalOpen) this.queue = [];
    while (this.queue.length && !this.busy && !this.s.over && !this.gone) { const q = this.queue.shift()!; if ('uid' in q) void this.play(q.uid, q.slot, TIMING.hurry); else this.act(q.c); }
  }
  /** Everyone goes back to idle a moment after a hit, unless the next card is already on its way. */
  private calmDown(ms: number) {
    clearTimeout(this.restTimer);
    this.restTimer = window.setTimeout(() => { if (!this.gone && !this.busy) this.field.rest(); }, ms);
  }

  /** `pace` shortens the way to the hit for a player who is ahead of the animations. */
  private async play(uid: number, slot = this.s.slot, pace = 1) {
    if (this.busy || this.s.over) return;
    this.buttons.get(uid)?.classList.remove('queued');
    const card = this.s.hand.find(c => c.uid === uid);
    // A card queued for an enemy that has just fallen stays in the hand.
    if (!card || !C.foes(this.s).some(f => f.slot === slot)) return;
    if (!C.affordable(this.s, card)) return this.refuse(card);
    this.s = C.aim(this.s, slot);
    const before = this.s, steps = C.playCard(before, uid), after = steps.at(-1)!.s, e = steps[0]!.e as Extract<C.CombatEvent, { t: 'play' }>, r = e.out;
    this.commit(steps);
    this.busy = 'card';
    this.begun();
    this.sel = -1;
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = '';
    this.app.clearFocus();
    this.hud({ ...before, left: before.left - r.cost });
    const b = this.buttons.get(uid);
    b?.classList.remove('focus');
    const side = r.side?.hit ? r.side : null, far = before.other?.slot ?? 0;
    if (b) this.fling(b, r.damage ? (side ? [slot, far] : [slot]) : null, pace);
    const { field } = this, { element } = r;
    field.show({ t: 'cast', card: card.id, element, strikes: r.damage > r.block, at: side ? [slot, far] : [slot], amount: r.damage, pace });
    await wait(TIMING.hit * pace);
    if (this.gone) return;
    this.s = after;
    const nth = before.played.length, last = after.over === 'win';
    if (r.block > 0) field.show({ t: 'gainBlock', amount: r.block, element });
    if (r.hurt || r.damage) field.show({ t: 'impact', who: slot, amount: r.hurt, element, card: card.id, nth, last }); else if (!r.block) { sfx.keep(); if (!r.inert) field.show({ t: 'empower', element }); }
    if (side?.damage) field.show({ t: 'impact', who: far, amount: side.hurt, element, card: card.id, nth });
    this.hud(after);
    field.show({ t: 'reaction', who: slot, name: r.k && r.name, element, locked: r.locked, weak: r.weak, nth: before.reactions + 1 });
    this.snap(slot, before.chain, after.chain, element);
    if (r.locked) this.say(before.hero ? `${r.name} · Back at full strength next turn` : `${r.name} · No bonus this turn`);
    else if (r.weak && this.lesson < Infinity) this.say(`${r.name} again · Half strength`);
    if (r.wash) this.say(`${ELEMENTS[before.brand!]} washed off`);
    if (side) field.show({ t: 'reaction', who: far, name: side.k && side.name, element, weak: side.weak, nth: before.reactions + 1 });
    if (r.actions) this.say(`+${actions(r.actions)}`);
    const bitten = Math.max(0, r.thorns + (r.side?.thorns ?? 0) - before.shield - r.block);
    if (bitten || r.selfHurt) field.show({ t: 'loss', who: 'hero', amount: bitten + r.selfHurt });
    if (r.heal) field.show({ t: 'heal', who: 'hero', amount: r.heal });
    for (const { e: more } of steps.slice(1)) this.announce(more);
    // A boss driven past half its health reels, and you know what comes at the end of the turn.
    for (const f of after.over ? [] : C.foes(after)) { const old = C.foes(before).find(x => x.slot === f.slot)!, next = C.trait(f, 'second'); if (next && f.foe <= f.foeMax / 2 && old.foe > f.foeMax / 2) { field.show({ t: 'stagger', who: f.slot }); this.say(`${this.unit(f.slot).name} staggers`); } }
    await this.land(after, r.hurt >= 30 ? TIMING.settleHeavy : TIMING.settle);
  }
  /** After a hit: the next card can go at once, unless that was the last one. */
  private async land(after: C.Combat, ms: number) {
    if (after.over) {
      await wait(ms);
      if (this.gone) return;
      this.field.rest();
      this.queue = [];
      return this.finish();
    }
    this.busy = '';
    this.calmDown(ms);
    this.render();
    this.drain();
  }

  /** The card itself flies at whoever it hits, or into the hero. It lands with the blow. */
  private fling(card: HTMLElement, at: number[] | null, pace: number) {
    if (calm()) return void card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TIMING.cardPlayed * pace, fill: 'forwards' });
    const a = this.ui.arena.getBoundingClientRect(), b = card.getBoundingClientRect(), points = at ? at.map(i => this.unit(i).fighter.point('chest')) : [this.field.hero.point('chest')];
    const x = a.left + points.reduce((n, p) => n + p.x, 0) / points.length / 100 * a.width - b.left - b.width / 2, y = a.top + points[0]!.y / 100 * a.height - b.top - b.height / 2;
    card.classList.add('flung');
    card.animate([{ transform: 'translateY(-1cqw) scale(1.06)', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(.24) rotate(${x < 0 ? -26 : 26}deg)`, opacity: 0 }], { duration: TIMING.cardPlayed * pace, fill: 'forwards', easing: 'cubic-bezier(.5,-.12,.85,.55)' });
  }
  /** Links of the chain that just gave way: a spark flies over, then each one snaps a note higher. */
  private snap(slot: number, from: number, to: number, element: Mark) {
    for (let n = from; n < to; n++) this.hues[n] = element;
    if (this.chain.hidden) return;
    for (let n = from + 1; n <= to; n++) void wait((n - from - 1) * TIMING.sparkNext).then(() => this.field.spark(slot, this.chain)).then(() => { if (this.gone) return; sfx.link(n); this.grow(this.chain); });
  }

  /** The hero's finisher: free, against everyone. */
  private async finisher() {
    const f = C.finisher(this.s), before = this.s;
    if (this.busy || this.s.over || !f) return;
    if (!C.finisherReady(before)) { sfx.deny(); const more = f.links - before.chain; return this.say(`${f.name}: ${more} more ${more === 1 ? 'link' : 'links'}`); }
    const steps = C.unleash(before), after = steps.at(-1)!.s, { hits } = steps[0]!.e as Extract<C.CombatEvent, { t: 'finisher' }>, { element } = stats({ id: f.look, up: false });
    this.commit(steps);
    this.busy = 'card';
    this.begun();
    this.sel = -1;
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = '';
    this.app.clearFocus();
    const at = hits.map(x => x.slot);
    this.ui.feedback.textContent = '';
    // The pointer still rests on the button. Its explanation must not cover the moment, so it stays away until the pointer has left.
    const { own } = this, speak = () => own.classList.remove('hush');
    own.classList.add('hush');
    setTimeout(() => { if (own.matches(':hover')) own.addEventListener('pointerleave', speak, { once: true }); else speak(); }, TIMING.finale + TIMING.number);
    if (calm()) this.say(f.name);
    else {
      this.field.show({ t: 'finale', name: f.name, links: Array.from({ length: f.links }, (_, i) => this.hues[i] ?? null), at });
      await wait(TIMING.finale - TIMING.hit);
      if (this.gone) return;
    }
    this.hues = [];
    this.field.show({ t: 'cast', card: f.look, element, strikes: true, at, amount: hits[0]!.amount });
    await wait(TIMING.hit);
    if (this.gone) return;
    this.s = after;
    const won = after.over === 'win';
    hits.forEach((x, i) => this.field.show({ t: 'impact', who: x.slot, amount: x.amount, element, card: f.look, last: won && !i }));
    if (!won) this.field.show({ t: 'finisher', who: hits[0]!.slot });
    this.hud(after);
    for (const { e } of steps.slice(1)) this.announce(e);
    await this.land(after, TIMING.settleHeavy);
  }

  /** Rare moments that need a word. Returns true if it had something to say. */
  private announce(e: C.CombatEvent): boolean {
    if (e.t === 'saved') { this.say('You refuse to drown'); this.field.show({ t: 'saved' }); return true; }
    if (e.t === 'wave') { this.say(`${this.s.tide!.name} · ${ELEMENTS[e.mark]} on everyone`); this.field.show({ t: 'wave', element: e.mark }); return true; }
    if (!('slot' in e)) return false;
    const { name } = this.unit(e.slot), { field } = this, who = e.slot;
    if (e.t === 'rebirth') { this.say(`${name} rises again`); field.show({ t: 'rebirth', who }); }
    else if (e.t === 'fall') {
      const left = this.units.find(u => u.slot !== e.slot)!, grief = ENEMIES[FIGHTS[this.s.fight]!.enemies[left.slot]!]!.traits.find(t => t.t === 'mourn');
      field.show({ t: 'fall', who }); this.say(grief ? `${name} falls · ${left.name}: ${grief.name}` : `${name} falls`);
      if (grief) field.show({ t: 'grieve', who: left.slot });
    }
    else if (e.t === 'leech' || e.t === 'mend') { field.show({ t: 'heal', who, amount: e.amount }); this.say(`${name} heals ${e.amount}`); }
    else if (e.t === 'brand') { this.say(`${name} leaves ${ELEMENTS[e.mark]} on you`); field.show({ t: 'brand', element: e.mark }); }
    else if (e.t === 'special') this.say(e.what.sap ? `${name} takes ${actions(e.what.sap)} from your next turn` : e.what.grit ? `${e.what.grit} Sea Grit in your discard pile` : `${name} grows stronger`);
    else return false;
    return true;
  }

  private async endTurn() {
    if (this.busy || this.s.over) return;
    this.busy = 'enemy';
    this.queue = [];
    this.field.rest();
    sfx.endTurn();
    this.begun();
    this.el.querySelector('#intro')?.remove();
    this.sel = -1;
    this.app.clearFocus();
    const steps = C.endTurn(this.s);
    this.commit(steps);
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = this.s.other ? 'The enemies move…' : `${this.unit(this.s.slot).name} moves…`;
    for (const b of this.buttons.values()) b.classList.remove('focus');
    this.hud(this.s, true);
    for (const { e, s } of steps) {
      if (this.gone) return;
      const blocked = this.s.shield > 0, { field } = this, u = 'slot' in e ? this.unit(e.slot) : this.units[0]!;
      if (e.t === 'dot') { this.s = s; field.show({ t: 'burn', who: e.slot, amount: e.amount, last: s.over === 'win' }); this.hud(s, true); await wait(TIMING.burn); }
      else if (e.t === 'frozen') { this.say(this.s.other ? `${u.name} is frozen` : 'Frozen · Attack cancelled'); field.show({ t: 'freeze', who: e.slot }); await wait(TIMING.frozen); }
      else if (e.t === 'attack') {
        field.show({ t: 'lunge', who: e.slot, blocked });
        await wait(TIMING.lungeHit);
        if (this.gone) return;
        field.show({ t: 'impact', who: 'hero', amount: e.loss, stopped: Math.max(0, this.s.shield - s.shield), by: e.slot }); this.s = s; this.hud(s, true);
        await wait(TIMING.lungeRest);
        if (this.units.length > 1) u.fighter.set('idle');
      } else if (e.t === 'remark') { this.s = s; u.fighter.set('idle'); this.hud(s, true); this.say(`${u.name} is marked with ${ELEMENTS[e.mark]}`); await wait(TIMING.remark); }
      else if (e.t === 'enrage') { this.say('Death Throes · Its attacks grow stronger'); field.show({ t: 'enrage', who: e.slot }); await wait(TIMING.enrage); }
      else if (e.t === 'second') {
        const was = this.s.other?.slot === e.slot ? this.s.other : this.s, next = C.foes(s).find(f => f.slot === e.slot)!;
        const def = ENEMIES[next.enemy]!, { name } = C.trait(was, 'second')!, words = def.lines?.open ?? '';
        if (calm()) { this.say(`${u.name} · ${name}`); if (words) this.speak(words); }
        field.show({ t: 'change', who: e.slot, name, words, element: def.tint ?? 0 });
        this.s = s; this.hud(s, true);
        if (!calm()) { this.ui.feedback.textContent = ''; this.speak(''); this.el.classList.add('staged'); }
        await this.pause(TIMING.change);
        if (this.gone) return;
        this.el.classList.remove('staged');
        field.lift();
        this.explain(briefs(def));
      }
      else if (this.announce(e)) { this.s = s; this.hud(s, true); await wait(TIMING.notice); }
      this.s = s;
    }
    if (this.gone) return;
    this.field.rest();
    this.busy = '';
    if (this.s.over) return this.finish();
    const bell = C.foes(this.s).find(f => f.toll !== null);
    if (bell) { sfx.toll(); this.say(`${C.trait(bell, 'toll')!.name}: ${ELEMENTS[bell.toll!]}`); }
    this.render(true);
  }

  private async finish() {
    this.busy = 'enemy';
    this.el.querySelector('#intro')?.remove();
    const won = this.s.over === 'win';
    this.hud(this.s, true);
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = '';
    this.say(won ? `${this.unit(this.s.slot).name} falls` : 'Lost to the tide');
    const words = won ? ENEMIES[FIGHTS[this.s.fight]!.enemies[this.s.slot]!]!.lines?.fall : '';
    if (words) this.speak(words, 0);
    if (won) { this.unit(this.s.slot).el.classList.add('beaten'); sfx.win(); } else sfx.lose();
    const boss = won && ENEMIES[this.s.enemy]!.kind === 'boss';
    this.field.show({ t: 'end', who: won ? this.s.slot : 'hero', boss });
    // A click or a key moves on, once the fall has been seen.
    await wait(TIMING.fall);
    await this.pause(boss ? TIMING.bossHold + TIMING.bossFade : TIMING.end - TIMING.fall + (words ? TIMING.lastWords : 0));
    if (!this.gone) this.app.go(finishCombat(this.app.run!));
  }

  /** A moment to watch. A click or a key moves on. */
  private async pause(ms: number) {
    await new Promise<void>(done => { const t = setTimeout(done, ms); this.skip = () => { clearTimeout(t); done(); }; });
    this.skip = null;
  }

  private keep(j: number) {
    const card = this.s.hand[j];
    if (this.busy || this.s.over || !card) return;
    this.s = C.toggleKeep(this.s, card.uid);
    this.app.save(setCombat(this.app.run!, this.s));
    this.app.closeModal();
    for (const [uid, b] of this.buttons) b.classList.toggle('kept', uid === this.s.kept);
    sfx.keep();
    this.say(this.s.kept === null ? 'Released' : `${cardName(card)} · Kept for next turn`);
    this.focus();
  }

  // ---------------------------------------------------------------- windows

  private pile(title: string, cards: CardInst[]) { if (!this.busy) this.app.showCards(title, cards); }

  private describeEnemy(slot: number) {
    const { s } = this, x = C.foes(s).find(f => f.slot === slot);
    if (this.busy || !x) return;
    const def = ENEMIES[x.enemy]!;
    this.app.openModal(h('div', { html: `<h2>${this.unit(slot).name}</h2><p>${x.frozen ? 'Frozen. It skips this turn.' : `This turn it attacks for ${C.blow(s, x.atk)}${x.guard ? ` and gains ${x.guard} armour` : ''}. ${specialText(C.special(s, x))}`} ${s.other ? 'Against both enemies, you' : 'You'} will lose ${C.forecast(s).lost} HP.</p>${def.rise ? `<p>Next turn it attacks for ${C.blow(s, C.nextAttack(s, x))}, as things stand. Some of its attacks are stronger than others, and all of them grow by ${def.rise} every turn.${x.thawed ? ` ${thawedText(x)}` : ''}</p>` : ''}`
      + (def.traits.length ? '<hr>' : '') + def.traits.map(t => `<p><b class="gold">${t.name}</b><br>${traitText(t, def.kind)}</p>`).join('') }));
  }

  /** The hero's own rules, how far along they are, and anything left on them. */
  private describeHero() {
    const { s } = this, hero = s.hero ? HEROES[s.hero]! : null;
    if (this.busy || !hero) return;
    const part = (name: string, text: string) => `<p><b class="gold">${name}</b><br>${text}</p>`, { rule, finisher } = hero;
    this.app.openModal(h('div', { html: `<h2>${hero.name}</h2>${s.brand === null ? '' : part(`Marked with ${ELEMENTS[s.brand]}`, brandText(s.brand))}${part(`${rule.name}${s.meter ? ` · ${s.meter}` : ''}`, rule.text)}${part(finisher.name, `${finisher.text} ${s.chain} of ${finisher.links} links are broken.`)}` }));
  }

  private inspect(j: number) {
    const { s } = this, card = s.hand[j];
    if (this.busy || s.over || !card) return;
    const r = C.resolve(s, card), f = C.forecast(s, r), cost = stats(card).cost, kept = s.hand.find(c => c.uid === s.kept);
    const use = h('button.primary', { 'data-nav': '', disabled: !C.affordable(s, card), onclick: () => { this.app.closeModal(); void this.play(card.uid); } }, 'Play card');
    const keep = h('button.secondary', { 'data-nav': '', onclick: () => this.keep(j) }, s.kept === card.uid ? 'Release card' : kept ? `Keep instead of ${cardName(kept)}` : 'Keep for next turn');
    this.app.openModal(h('div.inspect', null,
      h('div.big', null, cardShown(card)),
      h('div', null, h('div', { html: `<h2>${cardName(card)}</h2>${actions(cost)}　·　${r.inert ? 'No element' : ELEMENTS[r.element]}${explain(card, C.burnDamage(s)).map(t => `<p>${t}</p>`).join('')}<hr>`
        + `${s.mark === null || r.inert ? '' : `${ELEMENTS[s.mark]} → ${ELEMENTS[r.element]}<br>`}<b>${r.name}${r.weak ? ' ½' : ''}</b>　${r.text}<p>${s.other ? `${this.unit(s.slot).name}: ` : ''}${r.hurt} damage${r.side?.hit ? `<br>${this.unit(s.other!.slot).name}: ${r.side.hurt} damage${r.side.k ? `, ${r.side.name}` : ''}<br>` : ''}${r.block ? ` · +${r.block} Block` : ''}${r.draw ? ` · Draw ${r.draw}` : ''}<br>After this card: ${f.block} Block · ${this.outcome(r)}</p>` }), use, keep),
    ), { keep: () => this.keep(j), closed: () => this.focus() });
  }

  // ---------------------------------------------------------------- commands

  command(c: Command): boolean {
    if (this.skip) { this.skip(); return true; }
    if (this.held && c !== 'aim') { this.putBack(); this.focus(); if (c === 'back' || c === 'menu') return true; }
    if (!this.ui.matrix.hidden) { this.dismiss(); if (['back', 'guide', 'menu', 'ok'].includes(c)) return true; }
    this.request({ c });
    return true;
  }
  /** Called when the player switches from the mouse to keys, so the first arrow starts from the hovered card. */
  adopt(c: Command) { if (this.sel >= 0) this.last = this.sel; else if (c === 'right') this.last = -1; else if (c === 'left') this.last = 0; }

  private act(c: Command) {
    const mouse = this.app.device_ === 'mouse', { hand } = this.s;
    if (c === 'end') return void this.endTurn();
    if (c === 'finish') return void this.finisher();
    if (c === 'keep') {
      if (mouse) return this.keep(this.sel);
      if (this.zone === 'hand') return this.keep(this.last);
      // After the last action the highlight sits on End turn: bring it back so a card can be chosen.
      this.zone = 'hand'; this.focus(); return this.say('Choose a card, then keep it');
    }
    if (c === 'aim') { if (this.s.other) this.aim(this.s.other.slot); return; }
    if (c === 'guide') return this.s.mark === null ? this.app.showReactions() : this.reactions(true);
    if (c === 'menu') { if (this.zone === 'hand') return this.app.showMenu(); this.zone = 'hand'; return this.focus(); }
    if (c === 'back') { if (this.zone === 'hand') return this.inspect(this.last); this.zone = 'hand'; return this.focus(); }
    if (c === 'ok') {
      if (this.zone !== 'hand') return this.targets()[this.slot]!.click();
      if (this.canAct) void this.play(hand[this.last]?.uid ?? -1); else this.inspect(this.last);
      return;
    }
    if (c === 'up') { this.zone = this.zone === 'side' ? 'hand' : 'top'; this.slot = 0; }
    else if (c === 'down') { this.zone = this.zone === 'top' ? 'hand' : 'side'; this.slot = 1; }
    else {
      const step = c === 'right' ? 1 : -1;
      if (this.zone === 'hand') this.last = (this.last + step + hand.length) % Math.max(1, hand.length); else this.slot += step;
    }
    sfx.move();
    this.focus();
  }
}
