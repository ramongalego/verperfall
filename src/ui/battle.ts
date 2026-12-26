import type { App, View } from '../app.ts';
import { CARD_LIST, cardName, onSelf, stats } from '../content/cards.ts';
import { ALL, ELEMENTS, REACTIONS, pairKey } from '../content/elements.ts';
import { BRANDED, BRAND_TEXT, ENEMIES, FIGHTS, traitText } from '../content/enemies.ts';
import { HEROES } from '../content/heroes.ts';
import * as C from '../core/combat.ts';
import { finishCombat, setCombat } from '../core/run.ts';
import type { CardInst, Element as Mark } from '../core/types.ts';
import { ELEMENT_KEYS, FIELD, SCENES, TIMING } from '../art/settings.ts';
import { Battlefield, type Spot } from '../fx/battlefield.ts';
import { sfx } from '../fx/sound.ts';
import type { Command, Device } from '../input/input.ts';
import { calm } from '../settings.ts';
import { artUrl, hasArt } from './assets.ts';
import { actions, boxes, cardClass, cardFace, cardLabel, cardShown, detail, explain, kind, waits } from './card.ts';
import { h, wait } from './dom.ts';
import { actionDots, chainLinks, HealthBar, notices, pileFace, reactionPanel, signFace, signText, tokens, traitToken, type NoticeView, type SignView, type TokenView } from './hud.ts';
import { glyph, icon } from './icons.ts';

const thawedText = (f: C.Foe) => `${ENEMIES[f.enemy]!.kind === 'boss' ? 'This boss can’t be frozen.' : 'Already frozen once.'} Freeze halves its attack instead. A second Freeze in the same turn lowers it by 25%.`;

const EVERY: Record<number, string> = { 2: '2nd', 3: '3rd' };

type Zone = 'hand' | 'top' | 'side';
/** What the player asked for while a card was still resolving. */
type Queued = { c: Command } | { uid: number; slot?: number };
/** A card in the player's hand (the real one): being dragged, or clicked and waiting for a target. */
type Held = { uid: number; drag: boolean; /** Where on the card it was picked up, who was aimed at then, and how far it has been carried. Only for cards played on yourself. */ grab: { x: number; y: number }; slot: number; by: { x: number; y: number } };
/** Fights the practice duel, and stands in for a hero without art yet. */
const EXILE = { art: 'exile', name: 'Exile' };
const heroOf = ({ hero }: C.Combat) => (hero ? { art: hasArt(`fighters/${hero}/idle`) ? hero : EXILE.art, name: HEROES[hero]!.name } : EXILE);
/** Plays remembered while a card resolves: a whole hand. */
const AHEAD = 6;
/** How far the pointer moves before a press becomes a drag, in pixels. */
const DRAG_FROM = 7;

/** One enemy on screen: its place on the battlefield plus the pieces around it. Its slot never changes during a fight. */
interface Unit extends Spot { bar: HealthBar; intent: HTMLElement; sign: HTMLElement; traits: HTMLElement; preview: HTMLElement }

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
  /** What the card you clicked means, in boxes beside it. Dragging a card straight away shows none. */
  private says = h('div.says', { role: 'status' });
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
  /** What the hero carries, under the health bar like an enemy's rules: their meter, and symbols for the rest. */
  private chain = h('button.chain', { onclick: () => { if (C.finisherReady(this.s)) this.request({ c: 'finish' }); else this.describeHero(); } });
  private marks = h('div.marks', { onclick: () => this.describeHero() });
  private own = h('div.traits.own', { style: `--x:${FIELD.hero.x}%;--bar:20cqw` }, this.chain, this.marks);
  /** Enemies the player meets for the first time, or in a new shape, keep their name in view for a turn. */
  private fresh = new Set<number>();
  /** What somebody says out loud. */
  private line_ = h('p.spoken', { role: 'status' });
  private ui: Record<'arena' | 'defense' | 'shield' | 'matrix' | 'feedback' | 'info' | 'dots' | 'deck' | 'hand' | 'notes' | 'end' | 'discard', HTMLElement>;

  /** The last argument lets the art playground try other scenery and heroes. */
  constructor(app: App, combat: C.Combat, { scene = SCENES.battles[app.run?.act ?? 0]!, hero = heroOf(combat) } = {}) {
    this.app = app;
    this.s = combat;
    this.scene = scene;
    this.player = new HealthBar('#player', '');
    this.field = new Battlefield(hero, FIGHTS[combat.fight]!.enemies.map(id => id === 'heron-duel' ? { art: 'drowned-bride', name: 'Drowned Bride' } : ENEMIES[id]!));
    this.units = this.field.spots.map(spot => {
      const { slot, name } = spot;
      const u = { ...spot, bar: new HealthBar('.enemy', name), traits: h('div.traits'), preview: h('div.preview'), sign: h('div.sign'), intent: h('button.intent', { onclick: () => this.describeEnemy(slot) }) };
      spot.el.append(h('div.grab', { onclick: () => this.aim(slot) }), u.intent, u.bar.el, u.traits, u.preview);
      return u;
    });
    const ui = (this.ui = {
      arena: this.field.el,
      defense: h('div#defense'), shield: h('div#shield'),
      matrix: h('div#matrix', { hidden: true, onpointerenter: () => clearTimeout(this.guideTimer), onpointerleave: () => this.leaveGuide() }),
      feedback: h('div#feedback', { role: 'status' }),
      info: h('div#info'),
      dots: h('div#dots', { role: 'img' }),
      deck: h('button#deck.pile', { onclick: () => this.pile('Draw pile (random order)', [...this.s.pile].sort((a, b) => a.id.localeCompare(b.id))) }),
      hand: h('div#hand'),
      notes: h('div#notes'),
      end: h('button#end', { onclick: () => this.request({ c: 'end' }) }, 'End turn'),
      discard: h('button#discard.pile', { onclick: () => this.pile('Discard pile', this.s.used) }),
    });
    ui.defense.append(ui.shield);
    ui.arena.append(ui.defense, ui.matrix, this.player.el, this.own, ui.feedback, this.line_);
    this.el = h('div.battle', null, ui.arena, ui.info,
      h('article', null, h('aside', null, ui.dots, ui.deck), ui.hand, h('aside', null, ui.notes, ui.end, ui.discard)));
    if (app.run?.mode === 'duel') this.el.classList.add('duel');
    this.el.addEventListener('pointerdown', e => { if (!(e.target as Element).closest('#matrix,.affinity')) this.dismiss(); }, true);
    this.line.classList.add('aimline');
    this.line.innerHTML = '<path/><path/>';
    this.el.append(this.line, this.says);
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
      const r = this.buttons.get(this.held.uid)!.getBoundingClientRect(), x = this.at.x + this.held.by.x, y = this.at.y + this.held.by.y;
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

  /** Fights won in the player's first ever run. There the hero's rule is explained first and the finisher only in the second fight, so there is less to take in at once. */
  private get lesson() { const { run, meta } = this.app; return run?.mode === 'run' && !meta.runs ? run.tally.fights : Infinity; }

  private intro() {
    const met = this.app.meta.seen.enemies, foes = C.foes(this.s).map(f => ENEMIES[f.enemy]!);
    if (!foes.every(d => met[d.id])) for (const f of C.foes(this.s)) this.fresh.add(f.slot);
    this.hud();
    const words = foes.map(d => d.lines?.open).find(Boolean);
    if (words) this.speak(words, 0);
    this.hint();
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

  /** What is on the hero: an enemy's element, powers, and what earlier cards left for later. */
  private lasting(s: C.Combat): TokenView[] {
    const list: TokenView[] = [], back = s.answer.reduce((n, x) => n + x.amount, 0), more = waits(s.soon);
    if (s.brand !== null) list.push({ icon: ELEMENT_KEYS[s.brand], element: s.brand, note: `+${BRANDED}`, name: `${ELEMENTS[s.brand]} on you`, text: BRAND_TEXT, hot: true });
    for (const c of CARD_LIST) { const n = c.power ? C.count(s, c.power) : 0; if (n) list.push({ icon: 'draw', picture: artUrl(`cards/${c.id}`), note: n > 1 ? String(n) : '', name: c.name, text: explain({ id: c.id, up: false }, C.burnDamage(s)).join(' ') }); }
    if (s.primed) list.push({ icon: 'fire', element: 1, note: `+${s.primed}`, name: 'Next Fire card', text: `Your next Fire card this turn deals ${s.primed} more damage.`, hot: true });
    if (back) list.push({ icon: 'thorns', element: s.answer.at(-1)!.element, note: String(back), name: 'Hits back', text: `Each enemy that attacks you this turn loses ${back} HP.` });
    if (more) list.push({ icon: 'wait', note: '', name: 'Next turn', text: `You ${more}.` });
    return list;
  }
  private hud(s = this.s, resolving = false) {
    this.dismiss();
    this.foresee();
    const { player } = this, f = C.forecast(s), loss = resolving ? 0 : Math.min(f.lost, s.hp);
    player.set(s.hp, s.maxHp);
    player.warn(s.hp, loss);
    this.flag();
    const hero = s.hero ? HEROES[s.hero]! : null, broken = Number(this.own.dataset.meter ?? 0), marked = this.own.dataset.brand;
    if (hero && s.meter > broken && C.finisherReady(s)) { sfx.upgrade(); if (this.lesson < Infinity) this.say(`${hero.finisher.name} is ready · ${{ mouse: 'Click it', key: 'Press C', pad: 'Press RT' }[this.app.device_]} (free)`); }
    this.marks.innerHTML = tokens(this.lasting(s));
    if (s.brand !== null && !marked) { const el = this.marks.firstElementChild; if (el) this.grow(el as HTMLElement); }
    Object.assign(this.own.dataset, { meter: s.meter, brand: s.brand === null ? '' : 'on' });

    const alive = C.foes(s);
    for (const u of this.units) {
      const x = alive.find(y => y.slot === u.slot && (y.foe || alive.length === 1));
      u.el.classList.toggle('down', !x);
      u.el.classList.toggle('aimed', !!x && alive.length > 1 && s.slot === u.slot);
      if (!x) { u.bar.set(0); continue; }
      const { kind, traits } = ENEMIES[x.enemy]!;
      u.el.classList.toggle('named', this.fresh.has(u.slot) || (s.turn === 1 && !s.played.length));
      u.bar.el.classList.toggle('halves', !!C.trait(x, 'second'));
      u.bar.set(x.foe, x.foeMax, x.armour);
      const lost = alive.length > 1 ? `You will lose ${f.lost} HP from both enemies.` : `You will lose ${f.lost} HP.`;
      this.sign(u, x);
      u.intent.replaceChildren(u.sign, h('span', null, signText(this.view(x), lost)));
      if (x.mark !== null) u.intent.append(h('div.affinity', { role: 'img', 'aria-label': ELEMENTS[x.mark], html: glyph(x.mark),
        onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') this.reactions(this.pinned, u.slot); },
        onpointerleave: () => this.leaveGuide(),
        onclick: (e: Event) => { e.stopPropagation(); if (this.pinned) this.dismiss(); else this.reactions(true, u.slot); } }));
      const list: TokenView[] = [], states: TokenView[] = [];
      if (x.burn) states.push({ icon: 'burn', element: 1, note: String(x.burn), name: 'Burn', text: `Loses ${C.burnDamage(s)} HP at the end of each turn. ${x.burn} turn${x.burn === 1 ? '' : 's'} left.`, hot: true });
      if (x.dull) states.push({ icon: 'dull', note: C.dullness(s, x), name: 'Weakened', text: `Its next attack: ${C.dullness(s, x)}. ${C.halved(s, x) ? 'That is half, the most you can lower it.' : 'You can lower it by up to half.'}`, hot: true });
      if (x.magma) states.push({ icon: 'earth', element: 1, note: String(x.magma), name: 'Magma', text: `Loses ${x.magma} HP at the end of this turn.`, hot: true });
      for (const t of traits) {
        // The notch on the health bar stands for the second shape.
        if (t.t === 'second') continue;
        const wait = t.t === 'fuse' ? t.turns - ((s.turn - 1) % t.turns) - 1 : 0, now = C.shifted(x, s.turn);
        const element = t.t === 'toll' ? x.toll : t.t === 'remark' ? t.cycle[(s.turn - 1) % t.cycle.length]! : t.t === 'shift' ? now : 'element' in t ? t.element : null;
        const note = t.t === 'toll' ? `+${t.attack}` : t.t === 'resist' || t.t === 'shift' || t.t === 'guard' ? '½' : t.t === 'weak' ? '+½' : t.t === 'shell' ? t.cap : t.t === 'thorns' ? t.damage
          : t.t === 'fuse' ? wait : t.t === 'crack' ? `+${t.damage * Math.max(1, s.reactions)}` : t.t === 'mend' ? t.heal : t.t === 'pierce' ? t.attack : t.t === 'mourn' || t.t === 'restless' || t.t === 'enrage' || t.t === 'grudge' ? `+${t.attack}` : '';
        const hot = (t.t === 'enrage' && x.enraged) || (t.t === 'veil' && !s.played.length) || (t.t === 'fuse' && !wait) || (t.t === 'crack' && s.reactions) || (t.t === 'mourn' && alive.length === 1);
        list.push(traitToken(t, element, { note: String(note), text: traitText(t, kind), hot: !!hot }));
      }
      u.traits.innerHTML = tokens([...states, ...list]);
    }

    if (s.relics.includes('storm-glass')) this.app.tally('storm-glass', String(s.totalReactions % 3));
    const each = s.actions + C.count(s, 'storm'), rest = C.resting(s).map(k => REACTIONS[k]!.name), wave = C.waveIn(s);
    this.ui.dots.setAttribute('aria-label', `${actions(s.left)} left`); this.ui.dots.title = 'Actions';
    const shown = this.ui.dots.dataset.left === undefined ? s.left : Number(this.ui.dots.dataset.left);
    this.ui.dots.innerHTML = actionDots(s.left, each);
    this.ui.dots.dataset.left = String(s.left);
    // Each action flares up as it is spent or won.
    if (!calm()) for (let i = Math.min(shown, s.left); i < Math.max(shown, s.left); i++) this.ui.dots.children[i]?.animate([{ scale: 1.9, filter: 'brightness(2)' }, { scale: 1 }], 280);
    const notes: NoticeView[] = [];
    // Said only on the turn it comes, right above the button that brings it.
    if (s.tide && wave === 0) notes.push({ element: s.tide.mark, text: s.tide.name });
    if (rest.length) notes.push({ element: null, text: 'Resting until next turn:' }, { element: null, text: `${rest.slice(0, 2).join(', ')}${rest.length > 2 ? ',' : ''}` });
    if (rest.length > 2) notes.push({ element: null, text: rest.length > 4 ? `${rest[2]}, ${rest.length - 3} more` : rest.slice(2).join(', ') });
    this.ui.notes.innerHTML = notices(notes);
    for (const [pile, n, name] of [[this.ui.deck, s.pile.length, 'Draw pile'], [this.ui.discard, s.used.length, 'Discard pile']] as const) { pile.innerHTML = pileFace(n); pile.title = name; pile.setAttribute('aria-label', `${name}: ${n}`); }
    (this.ui.end as HTMLButtonElement).disabled = this.busy === 'enemy' || !!s.over;

    const { defense, shield } = this.ui;
    if (Number(shield.dataset.now ?? 0) < s.shield && !calm()) shield.animate([{ scale: 1.4, filter: 'brightness(1.6)' }, { scale: 1 }], 340);
    defense.hidden = !s.shield; player.el.classList.toggle('blocked', s.shield > 0);
    defense.setAttribute('aria-label', `${s.shield} Block`);
    this.field.ward(s.shield, f.raw ? Math.min(1, f.block / f.raw) : 1);
    shield.textContent = shield.dataset.now = String(s.shield);
    defense.dataset.help = `${f.raw} attack · ${f.raw - f.lost} blocked · ${f.lost} damage. ${C.count(s, 'bedrock') ? 'You keep unused Block.' : s.relics.includes('salt-ward') ? 'You keep up to 10 unused Block.' : 'Block resets each turn.'}`;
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
    const { hand } = this.s, box = this.ui.hand, before = new Map([...this.buttons].filter(([, b]) => !b.classList.contains('flung')).map(([uid, b]) => [uid, b.offsetLeft]));
    // A card that flew off can be shuffled and drawn again at once. Its old element has faded out for good, so it gets a new one.
    for (const [uid, b] of this.buttons) if (b.classList.contains('flung') || !hand.some(c => c.uid === uid)) { b.remove(); this.buttons.delete(uid); }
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
      // A full hand closes up, so it stays clear of the actions on its left and of End turn.
      const gap = Math.min(.48, (66 - hand.length * width) / Math.max(1, hand.length - 1));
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
      if (dx && !b.classList.contains('carried')) b.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: TIMING.cardSlide, easing: 'ease-out' });
    }
  }
  /** Names the reaction over every card that would set one off on the enemy you are aiming at: bright at full strength, faded at half, nothing once it is used up. */
  private flag() {
    for (const card of this.s.hand) {
      const button = this.buttons.get(card.uid), tag = button?.querySelector<HTMLElement>('.reacts');
      if (!button || !tag) continue;
      const on = this.s.over ? null : C.wouldReact(this.s, card), say = on && !on.spent ? on.weak ? `${on.name} ½` : on.name : '';
      if (tag.textContent !== say) tag.textContent = say;
      button.classList.toggle('reacting', !!say && !on!.weak);
      tag.classList.toggle('weak', !!on?.weak);
      // While something is on you, the Block that would wash it off lights up.
      button.classList.toggle('washing', this.s.brand !== null && !this.s.over && !!C.resolve(this.s, card).wash);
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
    }, h('span.reacts'));
  }

  // ---------------------------------------------------------------- mouse and touch: drag a card, or click it and then a target. A card for yourself can go anywhere

  /** Who a card is for. One for everyone or for yourself only needs to leave the hand. */
  private goal(uid: number): 'one' | 'all' | 'self' { const c = this.s.hand.find(x => x.uid === uid); return !c ? 'one' : stats(c).sweep ? 'all' : onSelf(stats(c)) ? 'self' : 'one'; }
  /** The enemy under the pointer. The areas are generous on purpose, except for a card that needs no enemy: that one has to be right on top of it. */
  private under(goal: 'one' | 'all' | 'self'): number | null {
    const a = this.ui.arena.getBoundingClientRect(), x = ((this.at.x - a.left) / a.width) * 100, y = ((this.at.y - a.top) / a.height) * 100;
    if (y < 14 || y > 88) return null;
    const reach = goal === 'self' ? 8 : this.units.length > 1 ? 13.5 : 23, near = C.foes(this.s).filter(f => Math.abs(this.unit(f.slot).x - x) < reach);
    return near[0]?.slot ?? null;
  }
  private overArena(part: number) { const a = this.ui.arena.getBoundingClientRect(); return this.at.y > a.top && this.at.y < a.top + a.height * part && this.at.x > a.left && this.at.x < a.right; }

  private pickUp(uid: number, drag: boolean) {
    const card = this.s.hand.find(c => c.uid === uid);
    if (!card || this.s.over || this.busy === 'enemy' || this.app.modalOpen) return;
    if (this.held) this.putBack();
    if (!C.affordable(this.s, card)) return this.refuse(card);
    const b = this.buttons.get(uid)!, home = this.home(b), from = drag && this.press ? this.press : this.at;
    this.held = { uid, drag, grab: { x: from.x - home.x, y: from.y - home.y }, slot: this.s.slot, by: { x: 0, y: 0 } };
    b.classList.add('armed');
    this.el.classList.add('holding');
    this.says.innerHTML = `<i>${kind(card)}</i>${boxes(card, C.burnDamage(this.s)).map(x => `<p><b>${x.name}</b>${x.text}</p>`).join('')}`;
    sfx.move();
    this.select(this.s.hand.indexOf(card));
    this.track();
  }
  private follow(x: number, y: number) {
    this.at = { x, y };
    const p = this.press;
    if (p && !this.held?.drag && Math.hypot(x - p.x, y - p.y) > DRAG_FROM) { this.pickUp(p.uid, true); this.press = null; }
    if (this.held) this.track();
  }
  /** The middle of a card's place in the hand, wherever the card itself is. */
  private home(b: HTMLElement) { const box = this.ui.hand.getBoundingClientRect(); return { x: box.left + b.offsetLeft + b.offsetWidth / 2, y: box.top + b.offsetTop + b.offsetHeight / 2 }; }
  /**
   * A clicked card only stands up, with its boxes, until the pointer has left the hand. From there on, and for a dragged card at once,
   * an arrow runs from it to the pointer and aims at whoever is under it. A card for yourself comes along with the pointer instead.
   */
  private track() {
    const { held } = this, b = held && this.buttons.get(held.uid);
    if (!held || !b) return;
    const goal = this.goal(held.uid), slot = this.under(goal), next = slot ?? (goal === 'self' ? held.slot : null), ready = this.lands(goal, slot), { x, y } = this.home(b);
    if (goal !== 'all' && next !== null && !this.busy && C.aim(this.s, next) !== this.s) { this.s = C.aim(this.s, next); this.hud(); this.hint(); }
    const top = y - b.offsetHeight * 0.87, out = this.at.y < top || (ready && goal !== 'self'), away = out || held.drag;
    this.read(b, !away);
    for (const u of this.units) u.el.classList.toggle('over', goal === 'all' ? ready : goal === 'one' && u.slot === slot);
    this.el.classList.toggle('inward', goal === 'self' && ready && away);
    if (goal === 'self') {
      b.classList.toggle('carried', away);
      b.classList.toggle('gliding', !held.drag);
      this.el.classList.toggle('carrying', away);
      const by = away ? { x: this.at.x - x - held.grab.x, y: this.at.y - y - held.grab.y } : { x: 0, y: 0 };
      held.by = { x: -by.x, y: -by.y };
      b.style.translate = `${by.x}px ${by.y}px`;
      return;
    }
    const o = this.el.getBoundingClientRect(), x0 = x - o.left, y0 = top - o.top, x1 = this.at.x - o.left, y1 = this.at.y - o.top;
    this.line.classList.toggle('out', out);
    this.line.classList.toggle('ready', ready);
    // Curves up out of the card, then bends to the pointer. The head points along the end of the curve.
    const cx = x0 + (x1 - x0) * 0.12, cy = Math.min(y0, y1) - Math.abs(x1 - x0) * 0.16, a = Math.atan2(y1 - cy, x1 - cx), size = o.width * 0.02;
    const tip = (turn: number, far: number) => `${x1 - Math.cos(a + turn) * far} ${y1 - Math.sin(a + turn) * far}`, [curve, head] = this.line.children;
    curve!.setAttribute('d', `M${x0} ${y0}Q${cx} ${cy} ${tip(0, size * 0.7)}`);
    head!.setAttribute('d', `M${x1} ${y1}L${tip(0.45, size)}L${tip(0, size * 0.7)}L${tip(-0.45, size)}Z`);
  }
  /** Opens or closes the boxes beside a card: on the side with more room, and never past the bottom of the screen. */
  private read(b: HTMLElement, on: boolean) {
    if (this.el.classList.contains('reading') === on) return;
    this.el.classList.toggle('reading', on);
    if (!on) return;
    const o = this.el.getBoundingClientRect(), { x, y } = this.home(b), { says } = this, wide = b.offsetWidth * 0.58 + o.width * 0.011, left = x - o.left < o.width / 2;
    says.classList.toggle('before', !left);
    says.style.left = left ? `${x - o.left + wide}px` : '';
    says.style.right = left ? '' : `${o.right - x + wide}px`;
    says.style.top = `${Math.min(y - o.top - b.offsetHeight * 0.87, o.height - says.offsetHeight - o.width * 0.01)}px`;
  }
  private drop() {
    const { held } = this;
    if (!held) return;
    const goal = this.goal(held.uid), slot = this.under(goal), b = this.buttons.get(held.uid);
    if (!this.lands(goal, slot)) return this.putBack();
    this.letGo();
    // A card that hits everyone never changes who you aim at.
    this.request({ uid: held.uid, slot: goal === 'all' ? undefined : slot ?? undefined });
    // It flies on from where it was let go. One that has to wait its turn goes back to the hand first.
    if (b && !b.classList.contains('flung')) b.style.translate = '';
  }
  /** Whether a card would be played if it were let go here. */
  private lands(goal: 'one' | 'all' | 'self', slot: number | null) { return goal === 'one' ? slot !== null : this.overArena(goal === 'all' ? 0.84 : 1); }
  private letGo() {
    const b = this.held && this.buttons.get(this.held.uid);
    this.held = null;
    b?.classList.remove('armed', 'carried', 'gliding');
    this.el.classList.remove('holding', 'carrying', 'inward', 'reading');
    for (const u of this.units) u.el.classList.remove('over');
  }
  private putBack() { const b = this.held && this.buttons.get(this.held.uid); this.letGo(); if (b) b.style.translate = ''; this.select(-1); }
  private refuse(card: CardInst) {
    sfx.deny(); this.say(this.s.left ? `Needs ${actions(stats(card).cost)}` : 'No actions left');
    this.ui.dots.animate([{ translate: '-.4cqw 0' }, { translate: '.4cqw 0' }, { translate: '0 0' }], 140);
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
    return this.zone === 'top' ? [...(this.chain.hidden ? [] : [this.chain]), ...C.foes(this.s).map(f => this.unit(f.slot).intent), ...this.app.headerButtons()] : [this.ui.deck, this.ui.end, this.ui.discard];
  }

  private outcome(r?: C.Outcome) {
    const f = C.forecast(this.s, r);
    return f.lost >= this.s.hp ? `<span class="warn">${f.lost} damage incoming, deadly</span>` : f.lost ? `${f.lost} damage incoming` : f.attacks ? 'Fully blocked' : 'No attack this turn';
  }
  /** What the highlighted card would do. Numbers change where they stand (foresee); the line at the top only names the reaction and says what gets in the way. */
  private hint() {
    if (this.busy || this.s.over) return;
    const { info } = this.ui, { s } = this, card = s.hand[this.sel], dots = [...this.ui.dots.children], fresh = !this.app.meta.runs;
    const cost = card ? C.costOf(s, card) : 0, would = card && C.affordable(s, card) ? C.resolve(s, card) : undefined;
    dots.forEach((d, i) => d.classList.toggle('spend', !!card && cost <= s.left && i < s.left && i >= s.left - cost));
    info.classList.toggle('peek', !!card);
    this.foresee(would, card?.uid);
    this.player.warn(s.hp, Math.min(C.forecast(s, would).lost, s.hp));
    if (!card) {
      const { tide } = s;
      // Pointers for newcomers only, except the tide, which belongs to the place.
      info.innerHTML = tide && s.turn === 1 && !s.played.length ? `<strong>${glyph(tide.mark)}${tide.name}</strong><div class="detail">Leaves ${ELEMENTS[tide.mark]} on everyone every ${EVERY[tide.every] ?? `${tide.every}th`} turn</div>`
        : fresh && !this.canAct ? '<div class="detail">End your turn. You can keep 1 card for the next one</div>'
        : fresh && s.other && !s.played.length ? `<div class="detail">${{ mouse: 'Drag a card to either enemy', key: 'Q switches between the enemies', pad: 'LB switches between the enemies' }[this.app.device_]}</div>`
        : fresh && s.mark !== null && (this.app.run?.path.length ?? 0) < 2 ? `<div class="detail">The enemy is marked with ${glyph(s.mark)}. Play another element to react</div>` : '';
      return;
    }
    if (!would) { info.innerHTML = `<div class="detail"><span class="warn">${s.left ? `Needs ${actions(cost)}, you have ${s.left}` : 'No actions left'}</span></div>`; return; }
    const r = would, shell = C.trait(s, 'shell'), side = r.side?.hit ? r.side : null, back = r.thorns + (r.side?.thorns ?? 0), stopped = r.damage - r.hurt;
    const hush = !s.played.length && !r.inert ? C.trait(s, 'veil') : undefined, wall = s.other && r.damage ? C.trait(s.other, 'guard') : undefined, warn = (t: string) => `<span class="warn">${t}</span>`;
    // Nothing more can be taken off: say so instead of promising it.
    const limit = !!r.k && /^\D*next attack( by \d+%?)?\.$/.test(r.text) && C.halved(s);
    const says = [
      limit ? warn('Its next attack is already halved') : r.k || r.locked ? r.text.replace(/\.$/, '') : '', side?.k ? `${side.name} on ${this.unit(s.other!.slot).name}` : '',
      r.weak && !r.meter && s.hero ? warn(`${HEROES[s.hero]!.rule.gain}s no ${HEROES[s.hero]!.rule.unit}`) : '',
      r.wash ? `Washes off ${glyph(s.brand!)}` : '', r.actions ? `+${actions(r.actions)}` : '',
      shell && r.damage === shell.cap && (!r.k || r.k === 'same') ? warn(`${shell.name}: at most ${shell.cap} damage`) : '', hush ? warn(`${hush.name}: no damage`) : '', wall ? warn(`${wall.name}: half damage`) : '',
      stopped && !side ? warn(`Armor stops ${stopped}`) : '', back ? warn(`You take ${back} damage`) : '',
    ].filter(Boolean);
    const name = r.k || r.locked || fresh ? `<strong class="el-${ELEMENT_KEYS[r.element]}">${s.mark === null || r.inert ? '' : glyph(s.mark)}${r.inert ? '' : glyph(r.element)}${r.name.replace(/ (spent|rests)$/, '')}${r.weak ? ' ½' : ''}</strong>` : '';
    info.innerHTML = name + (says.length ? `<div class="detail">${says.map(t => `<span>${t}</span>`).join('')}</div>` : '');
  }
  private view(x: C.Foe, atk = x.atk, frozen = x.frozen, branded = this.s.brand !== null, dull = x.dull): SignView {
    const { s } = this;
    return { frozen, attack: C.quiet(s, x) ? null : C.blow(s, atk, branded), guard: x.guard, what: C.special(s, x), next: C.blow(s, C.nextAttack(s, { ...x, dull })) };
  }
  /** The sign above an enemy, as it stands or as a card would leave it. */
  private sign(u: Unit, x: C.Foe, after?: C.Side | C.Outcome, washed = false) {
    const now = this.view(x), then = after ? this.view(x, after.atk, x.frozen || after.freeze, this.s.brand !== null && !washed, after.dull) : now;
    u.sign.innerHTML = signFace(then);
    u.sign.classList.toggle('hits', then.attack !== null && !then.frozen);
    u.sign.classList.toggle('less', then.frozen !== now.frozen || (then.attack ?? 0) < (now.attack ?? 0) || (then.attack === null && then.next < now.next));
    u.sign.classList.toggle('more', !then.frozen && (then.attack ?? 0) > (now.attack ?? 0));
  }
  /** The hero's meter, as it stands or as a card would leave it. Full, it turns into the finisher's button. */
  private links(r?: C.Outcome, meter = this.s.meter) {
    const { s } = this, hero = s.hero ? HEROES[s.hero]! : null;
    this.chain.hidden = !hero;
    if (!hero) return;
    const { rule, finisher } = hero, then = r ? C.meterAfter(s, r) : meter, ready = C.finisherReady(s) && then >= finisher.links;
    this.chain.innerHTML = (ready ? `${finisher.name} ${icon('attack')}${finisher.damage}` : chainLinks(meter, finisher.links, this.hues, then) + (meter || then ? `<b>+${then * rule.damage}</b>` : ''))
      + `<span><b class="gold">${rule.name}</b><br>${rule.text}<br><b class="gold">${finisher.name}</b><br>${finisher.text}</span>`;
    this.chain.setAttribute('aria-label', ready ? `${finisher.name}: ${finisher.damage} damage to every enemy` : `${rule.name}: ${meter} of ${finisher.links} ${rule.unit}s broken`);
    this.chain.classList.toggle('ready', ready);
  }
  /** Shows what the highlighted card would do, each number in its own place: on the card, on the enemies, on their signs, on your Block and on your meter. */
  private foresee(r?: C.Outcome, uid?: number) {
    const { s } = this, { defense, shield } = this.ui, foes = C.foes(s);
    this.links(r);
    for (const u of this.units) { u.preview.textContent = ''; u.bar.threaten(0, 0); const x = foes.find(f => f.slot === u.slot); if (x) this.sign(u, x); }
    if (r) for (const f of foes) {
      const u = this.unit(f.slot), x = f.slot === s.slot ? r : r.side, n = Math.min(f.foe, x?.hurt ?? 0);
      u.bar.threaten(f.foe, n);
      u.preview.textContent = !n ? '' : n === f.foe ? 'Defeats it' : `−${n}`;
      if (x) this.sign(u, f, x, !!r.wash);
    }
    const block = s.shield + (r?.block ?? 0);
    shield.textContent = String(block); shield.classList.toggle('soon', !!r?.block); defense.hidden = !block;
    for (const [id, b] of this.buttons) {
      const card = s.hand.find(c => c.uid === id), mine = r && id === uid ? r : null;
      if (card) for (const [stat, base, now] of [['attack', C.grown(s, card).damage, mine?.damage], ['block', C.grown(s, card).block, mine?.block]] as const) {
        const el = b.querySelector<HTMLElement>(`[data-stat=${stat}]`);
        if (!el) continue;
        el.lastChild!.textContent = String(now ?? base);
        el.className = now === undefined || now === base ? '' : now > base ? 'up' : 'down';
      }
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
      const k = pairKey(mark, element), same = element === mark;
      return { element, name: same ? 'Resonance' : REACTIONS[k]!.name, text: same ? `+${C.resonance(s)} damage.` : C.reactionText(s, k === '02' && thawed ? '24' : k, C.strength(s, k) === 0.5), left: element === mark ? 1 : C.strength(s, k), inHand: s.hand.some(c => stats(c).element === element) };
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
    // The card itself says whether it is a blow or a guard: Block from a reaction does not turn a punch into a guard.
    const own = stats(card), strikes = r.damage > 0 && own.damage > own.block;
    // What it spends leaves the meter with the card, not after the blow.
    const spent = r.spends ? Array.from({ length: before.meter }, (_, i): Mark | null => this.hues[i] ?? null) : [];
    if (spent.length) this.field.release(spent, this.chain, strikes ? slot : 'hero', TIMING.hit * pace);
    this.hud({ ...before, left: before.left - r.cost });
    if (spent.length) this.links(undefined, 0);
    const b = this.buttons.get(uid);
    b?.classList.remove('focus');
    const side = r.side?.hit ? r.side : null, far = before.other?.slot ?? 0;
    if (b) this.fling(b, r.damage && !onSelf(own) ? (side ? [slot, far] : [slot]) : null, pace);
    const { field } = this, { element } = r;
    field.show({ t: 'cast', card: card.id, element, strikes, at: side ? [slot, far] : [slot], amount: r.damage, pace, move: spent.length ? 'spend' : undefined });
    await wait(TIMING.hit * pace);
    if (this.gone) return;
    this.s = after;
    const nth = before.played.length, last = after.over === 'win';
    if (r.block > 0) field.show({ t: 'gainBlock', amount: r.block, element });
    // A card can land more than once, and powers add blows of their own in their own color. An enemy that falls takes it all at once.
    const land = (who: number, x: C.Side | C.Outcome) => {
      const blows = x.blows.length && (last || steps.length < 2) ? x.blows : [{ amount: x.hurt, element }];
      blows.forEach((b, i) => {
        const hit = () => field.show({ t: 'impact', who, amount: b.amount, element: b.element, card: b.element === element ? card.id : undefined, nth: nth + i, last: last && i === blows.length - 1 });
        if (i) setTimeout(() => { if (!this.gone) hit(); }, i * TIMING.again); else hit();
      });
      return (blows.length - 1) * TIMING.again;
    };
    let more = 0;
    if (r.hurt || r.damage) more = land(slot, r); else if (!r.block) { sfx.keep(); if (!r.inert) field.show({ t: 'empower', element }); }
    if (side?.damage) more = Math.max(more, land(far, side));
    if (spent.length) field.show({ t: 'spent', who: strikes ? slot : 'hero', links: spent, of: C.finisher(before)!.links });
    this.hud(after);
    field.show({ t: 'reaction', who: slot, name: r.k && r.name, element, locked: r.locked, weak: r.weak, nth: before.reactions + 1 });
    if (r.spends) this.hues = [];
    this.snap(slot, r.spends ? 0 : before.meter, after.meter, element);
    if (r.locked && !before.hero) this.say(`${r.name} · No bonus this turn`);
    else if (r.weak && this.lesson < Infinity) this.say(`${r.name} again · Half strength${before.hero && !r.meter ? `, ${HEROES[before.hero]!.rule.gain.toLowerCase()}s no ${HEROES[before.hero]!.rule.unit}` : ''}`);
    if (side) field.show({ t: 'reaction', who: far, name: side.k && side.name, element, weak: side.weak, nth: before.reactions + 1 });
    if (r.actions) this.say(`+${actions(r.actions)}`);
    const bitten = Math.max(0, r.thorns + (r.side?.thorns ?? 0) - before.shield - r.block);
    if (bitten) field.show({ t: 'loss', who: 'hero', amount: bitten });
    const life = after.maxHp - before.maxHp;
    if (r.heal || life) field.show({ t: 'heal', who: 'hero', amount: r.heal + life });
    if (life) this.say(`+${life} max HP`);
    for (const { e } of steps.slice(1)) this.announce(e);
    // A boss driven past half its health reels, and you know what comes at the end of the turn.
    for (const f of after.over ? [] : C.foes(after)) { const old = C.foes(before).find(x => x.slot === f.slot)!, next = C.trait(f, 'second'); if (next && f.foe <= f.foeMax / 2 && old.foe > f.foeMax / 2) { field.show({ t: 'stagger', who: f.slot }); this.say(`${this.unit(f.slot).name} staggers`); } }
    await this.land(after, (r.hurt >= 30 ? TIMING.settleHeavy : TIMING.settle) + (last ? more : 0));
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
    // A card that was carried flies on from exactly where it was let go.
    const from = card.style.translate ? getComputedStyle(card).transform : 'translateY(-1cqw) scale(1.06)';
    card.classList.add('flung');
    if (calm()) return void card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TIMING.cardPlayed * pace, fill: 'forwards' });
    const a = this.ui.arena.getBoundingClientRect(), b = card.getBoundingClientRect(), points = at ? at.map(i => this.unit(i).fighter.point('chest')) : [this.field.hero.point('chest')];
    const x = a.left + points.reduce((n, p) => n + p.x, 0) / points.length / 100 * a.width - b.left - b.width / 2, y = a.top + points[0]!.y / 100 * a.height - b.top - b.height / 2;
    card.animate([{ transform: from, opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(.24) rotate(${x < 0 ? -26 : 26}deg)`, opacity: 0 }], { duration: TIMING.cardPlayed * pace, fill: 'forwards', easing: 'cubic-bezier(.5,-.12,.85,.55)' });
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
    if (!C.finisherReady(before)) { sfx.deny(); const more = f.links - before.meter; return this.say(`${f.name}: break ${more} more ${more === 1 ? 'link' : 'links'}`); }
    const steps = C.unleash(before), after = steps.at(-1)!.s, { hits } = steps[0]!.e as Extract<C.CombatEvent, { t: 'finisher' }>, { element } = stats({ id: f.look, up: false });
    this.commit(steps);
    this.busy = 'card';
    this.begun();
    this.sel = -1;
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = '';
    this.app.clearFocus();
    const at = hits.map(x => x.slot), links = Array.from({ length: f.links }, (_, i) => this.hues[i] ?? null);
    this.ui.feedback.textContent = '';
    // The pointer still rests on the button. Its explanation must not cover the moment, so it stays away until the pointer has moved off it.
    // Asking for :hover is not enough: the button changes under a pointer that rests, and the browser only notices later.
    const { own } = this, moved = (e: PointerEvent) => { if (own.contains(e.target as Node)) return; own.classList.remove('hush'); window.removeEventListener('pointermove', moved); };
    own.classList.add('hush');
    window.addEventListener('pointermove', moved, { signal: this.off.signal });
    if (calm()) this.say(f.name);
    else {
      this.field.show({ t: 'finale', name: f.name, links, at });
      await wait(TIMING.finale - TIMING.hit);
      if (this.gone) return;
    }
    this.hues = [];
    this.field.show({ t: 'cast', card: f.look, element, strikes: true, at, amount: hits[0]!.amount, move: 'finisher' });
    await wait(TIMING.hit);
    if (this.gone) return;
    this.s = after;
    const won = after.over === 'win';
    hits.forEach((x, i) => this.field.show({ t: 'impact', who: x.slot, amount: x.amount, element, card: f.look, last: won && !i }));
    hits.forEach((x, i) => this.field.scatter(x.slot, links.filter((_, j) => j % hits.length === i)));
    if (!won) this.field.show({ t: 'finisher', who: hits[0]!.slot });
    this.hud(after);
    for (const { e } of steps.slice(1)) this.announce(e);
    await this.land(after, TIMING.settleHeavy);
  }

  /** Rare moments that need a word. Returns true if it had something to say. */
  private announce(e: C.CombatEvent): boolean {
    if (e.t === 'saved') { this.say('You survive a lethal hit'); this.field.show({ t: 'saved' }); return true; }
    if (e.t === 'wave') { this.say(`${this.s.tide!.name} · ${ELEMENTS[e.mark]} on everyone`); this.field.show({ t: 'wave', element: e.mark, art: this.s.tide!.art }); return true; }
    if (!('slot' in e)) return false;
    const { name } = this.unit(e.slot), { field } = this, who = e.slot;
    if (e.t === 'rebirth') { this.say(`${name} rises again`); field.show({ t: 'rebirth', who }); }
    else if (e.t === 'fall') {
      const left = this.units.find(u => u.slot !== e.slot)!, grief = ENEMIES[FIGHTS[this.s.fight]!.enemies[left.slot]!]!.traits.find(t => t.t === 'mourn');
      field.show({ t: 'fall', who }); this.say(grief ? `${name} falls · ${left.name}: ${grief.name}` : `${name} falls`);
      if (grief) field.show({ t: 'grieve', who: left.slot });
    }
    else if (e.t === 'leech' || e.t === 'mend') { field.show({ t: 'heal', who, amount: e.amount }); }
    else if (e.t === 'brand') { if (this.lesson < Infinity) this.say(`${name} leaves ${ELEMENTS[e.mark]} on you`); field.show({ t: 'brand', element: e.mark }); }
    else if (e.t === 'special' || e.t === 'rest') {
      const { grit, grow, heal, sap } = e.what, guard = e.t === 'rest' ? e.guard : 0;
      if (guard) field.show({ t: 'brace', who, amount: guard });
      if (grow) field.show({ t: 'gather', who, amount: grow });
      if (heal) field.show({ t: 'heal', who, amount: heal });
      if (grit || sap) field.show({ t: 'curse', who, words: grit ? `${grit} Sea Grit` : `−${actions(sap!)}` });
      // Winding up, or reaching out to leave an element on you.
      if (e.t === 'rest' && !guard && !grow && !heal && !grit && !sap) field.show({ t: 'windup', who });
    }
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
    this.fresh.clear();
    this.sel = -1;
    this.app.clearFocus();
    const steps = C.endTurn(this.s), owed = this.s.soon.block;
    this.commit(steps);
    this.ui.info.classList.remove('peek'); this.ui.info.textContent = '';
    for (const b of this.buttons.values()) b.classList.remove('focus');
    this.hud(this.s, true);
    for (const { e, s } of steps) {
      if (this.gone) return;
      const blocked = this.s.shield > 0, { field } = this, u = 'slot' in e ? this.unit(e.slot) : this.units[0]!;
      if (e.t === 'dot') { this.s = s; field.show({ t: 'burn', who: e.slot, amount: e.amount, last: s.over === 'win' }); this.hud(s, true); await wait(TIMING.burn); }
      else if (e.t === 'frozen') { this.say(this.s.other ? `${u.name} is frozen` : 'Frozen · Skips its turn'); field.show({ t: 'freeze', who: e.slot }); await wait(TIMING.frozen); }
      else if (e.t === 'attack') {
        field.show({ t: 'lunge', who: e.slot, blocked });
        await wait(TIMING.lungeHit);
        if (this.gone) return;
        field.show({ t: 'impact', who: 'hero', amount: e.loss, stopped: Math.max(0, this.s.shield - s.shield), by: e.slot }); this.s = s; this.hud(s, true);
        await wait(TIMING.lungeRest);
        if (this.units.length > 1) u.fighter.set('idle');
      } else if (e.t === 'answer') {
        e.blows.forEach((b, i) => setTimeout(() => { if (!this.gone) field.show({ t: 'impact', who: e.slot, amount: b.amount, element: b.element, nth: i, last: s.over === 'win' && i === e.blows.length - 1 }); }, i * TIMING.again));
        this.s = s; this.hud(s, true);
        await wait(TIMING.burn + (e.blows.length - 1) * TIMING.again);
      } else if (e.t === 'remark') { this.s = s; u.fighter.set('idle'); this.hud(s, true); if (this.lesson < Infinity) this.say(`${u.name} is marked with ${ELEMENTS[e.mark]}`); const mark = u.intent.querySelector<HTMLElement>('.affinity'); if (mark) this.grow(mark); await wait(TIMING.remark); }
      else if (e.t === 'enrage') { this.say('Death Throes · Its attacks get stronger'); field.show({ t: 'enrage', who: e.slot }); await wait(TIMING.enrage); }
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
        this.fresh.add(e.slot); this.hud();
      }
      else if (this.announce(e)) { this.s = s; this.hud(s, true); await wait(e.t === 'rest' ? TIMING.quiet : e.t === 'special' ? TIMING.remark : TIMING.notice); }
      this.s = s;
    }
    if (this.gone) return;
    this.field.rest();
    this.busy = '';
    if (this.s.over) return this.finish();
    if (owed) this.field.show({ t: 'gainBlock', amount: owed });
    const bell = C.foes(this.s).find(f => f.toll !== null);
    if (bell) { sfx.toll(); this.say(`${C.trait(bell, 'toll')!.name}: ${ELEMENTS[bell.toll!]}`); }
    this.render(true);
  }

  private async finish() {
    this.busy = 'enemy';
    this.fresh.clear();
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
    const { lost } = C.forecast(s), words = signText(this.view(x), `You will lose ${lost} HP${s.other ? ' from both enemies' : ''}.`);
    this.app.openModal(h('div', { html: `<h2>${this.unit(slot).name}</h2><p>${words}</p>`
      + (def.rise ? `<p>Its attacks deal ${def.rise} more each turn.</p>` : '') + (x.thawed ? `<p>${thawedText(x)}</p>` : '')
      + (def.traits.length ? '<hr>' : '') + def.traits.map(t => `<p><b class="gold">${t.name}</b><br>${traitText(t, def.kind)}</p>`).join('') }));
  }

  /** The hero's own rules, how far along they are, and anything left on them. */
  private describeHero() {
    const { s } = this, hero = s.hero ? HEROES[s.hero]! : null;
    if (this.busy || !hero) return;
    const part = (name: string, text: string) => `<p><b class="gold">${name}</b><br>${text}</p>`, { rule, finisher } = hero;
    this.app.openModal(h('div', { html: `<h2>${hero.name}</h2>${this.lasting(s).map(x => part(x.name, x.text)).join('')}${part(rule.name, `${rule.text}<br>Broken now: ${s.meter} of ${finisher.links}.`)}${part(finisher.name, finisher.text)}` }));
  }

  private inspect(j: number) {
    const { s } = this, card = s.hand[j];
    if (this.busy || s.over || !card) return;
    const r = C.resolve(s, card), f = C.forecast(s, r), cost = C.costOf(s, card), kept = s.hand.find(c => c.uid === s.kept);
    const use = h('button.primary', { 'data-nav': '', disabled: !C.affordable(s, card), onclick: () => { this.app.closeModal(); void this.play(card.uid); } }, 'Play card');
    const keep = h('button.secondary', { 'data-nav': '', onclick: () => this.keep(j) }, s.kept === card.uid ? 'Release card' : kept ? `Keep instead of ${cardName(kept)}` : 'Keep for next turn');
    this.app.openModal(h('div.inspect', null,
      h('div.big', null, cardShown(card)),
      h('div', null, h('div', { html: `<h2>${cardName(card)}</h2>${actions(cost)}　·　${r.inert ? 'No element' : ELEMENTS[r.element]}　·　${kind(card)}${detail(card, C.burnDamage(s)).map(t => `<p>${t}</p>`).join('')}<hr>`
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
      this.zone = 'hand'; this.focus(); return this.say('Choose a card to keep first');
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
