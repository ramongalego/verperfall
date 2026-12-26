import { ELEMENTS, REACTIONS, pairKey } from '../content/elements.ts';
import { BRANDED, ENEMIES, FIGHTS } from '../content/enemies.ts';
import { stats } from '../content/cards.ts';
import { HEROES } from '../content/heroes.ts';
import { shuffle } from './rng.ts';
import type { Bonus, CardInst, Element, HeroRule, Power, Rng, Special, TideDef, Trait } from './types.ts';

/** Four actions and six cards everywhere, as in the prototype: long reaction chains are what sets this game apart. */
export const PACE = { actions: 4, hand: 6 };
export const HAND_MAX = 9;
const BURN = 6;
/** What a mixed reaction is worth each time it is used in one turn: all of it, half, then nothing. Every turn starts afresh. The practice duel lets reactions rest instead. */
export const FADE = [1, 0.5, 0];

/** One enemy. */
export interface Foe {
  enemy: string;
  /** 0 stands in front (left), 1 behind. Never changes during a fight. */
  slot: number;
  foe: number; foeMax: number;
  /** Added to every attack; grows with map depth. */
  might: number;
  armour: number;
  mark: Element | null;
  atk: number; guard: number;
  frozen: boolean;
  /** Freeze only halves its attack: it was frozen before, or it is a boss. Never set in the practice duel. */
  thawed?: boolean;
  /** Turns of burn left, and damage waiting for turn end. */
  burn: number; magma: number;
  toll: Element | null; tollCycle: Element[];
  enraged: boolean; reborn: boolean;
  /** The turn on which its moves started from the top: later than 1 for a boss in its second shape. */
  since?: number;
  /** What was taken off its next attack during a turn without one: first the part that is kept, then the amount. */
  dull?: Dull | null;
}
export interface Dull { keep: number; cut: number }
const foeOf = (f: Foe): Foe => ({
  enemy: f.enemy, slot: f.slot, foe: f.foe, foeMax: f.foeMax, might: f.might, armour: f.armour, mark: f.mark, atk: f.atk, guard: f.guard,
  frozen: f.frozen, thawed: f.thawed, burn: f.burn, magma: f.magma, toll: f.toll, tollCycle: f.tollCycle, enraged: f.enraged, reborn: f.reborn, since: f.since, dull: f.dull,
});

/** Everything about one fight. Plain JSON, so it can be saved at any moment. The targeted enemy's fields sit directly on it. */
export interface Combat extends Foe {
  /** The enemy you are not aiming at, if there is a living one. */
  other: Foe | null;
  /** Key into FIGHTS. */
  fight: string;
  /** Key into HEROES. Null in the practice duel, which has no hero rule. */
  hero: string | null;
  /** The hero's own number: broken links for the Exile. */
  meter: number;
  hp: number; maxHp: number;
  shield: number;
  turn: number; left: number;
  /** Actions per turn, and the hand you draw back up to. */
  actions: number; handSize: number;
  hand: CardInst[]; pile: CardInst[]; used: CardInst[]; gone: CardInst[];
  /** uid of the card held for next turn. */
  kept: number | null;
  /** Reaction key -> the turn it is resting. Only in the practice duel. */
  locks: Record<string, number>;
  /** Reactions used this turn, once for every card that did. Resonance is `same`. */
  fresh: string[];
  /** Elements played this turn, in order. */
  played: Element[];
  /** Mixed reactions this turn, and over the whole fight. */
  reactions: number; totalReactions: number;
  resonances: number;
  /** Extra damage waiting for the next Fire card this turn. */
  primed: number;
  /** What waits for the start of your next turn. */
  soon: { block: number; draw: number; actions: number };
  /** What every enemy that attacks you this turn takes. */
  answer: Blow[];
  /** uid -> how often a card that grows was played in this fight. */
  grown: Record<number, number>;
  relics: string[];
  powers: Power[];
  /** Actions the enemy has taken from your next turn. */
  sapped: number;
  /** Sea Grit cards made so far, for unique ids. */
  gritted: number;
  /** Times you can survive a lethal hit. */
  lifelines: number;
  /** An element left on you. Attacks hit harder until a card gives you Block. */
  brand: Element | null;
  /** How often each mixed reaction was used, for the collection. */
  made: Record<string, number>;
  /** The wave that comes back every few turns, if this fight has one. */
  tide: Pick<TideDef, 'name' | 'art' | 'mark' | 'every'> | null;
  rng: Rng;
  over: 'win' | 'loss' | null;
}

export type CombatEvent =
  | { t: 'play'; card: CardInst; out: Outcome }
  // `slot` says which enemy it is about.
  | { t: 'dot'; slot: number; amount: number }
  | { t: 'attack'; slot: number; raw: number; loss: number }
  /** You hit back at an enemy that has just attacked. */
  | { t: 'answer'; slot: number; amount: number; blows: Blow[] }
  /** A turn without an attack: what it did instead. */
  | { t: 'rest'; slot: number; guard: number; what: Special }
  | { t: 'frozen'; slot: number }
  | { t: 'remark'; slot: number; mark: Element }
  | { t: 'enrage'; slot: number }
  | { t: 'special'; slot: number; what: Special }
  | { t: 'leech'; slot: number; amount: number }
  | { t: 'mend'; slot: number; amount: number }
  | { t: 'rebirth'; slot: number }
  /** One of two enemies died; the fight goes on. */
  | { t: 'fall'; slot: number }
  /** An attack left its element on you, or a wave did on everyone. */
  | { t: 'brand'; slot: number; mark: Element }
  | { t: 'wave'; mark: Element }
  /** A boss took its second shape. */
  | { t: 'second'; slot: number }
  | { t: 'finisher'; hits: { slot: number; amount: number }[] }
  | { t: 'saved' }
  | { t: 'turn' }
  | { t: 'win' }
  | { t: 'loss' };
/** Each event carries the state right after it, so the screen can animate step by step. */
export type Step = { e: CombatEvent; s: Combat };

/** What a card would do right now. The preview and the real play both come from this. */
export interface Outcome {
  element: Element;
  /** '' none, 'same' resonance, otherwise a REACTIONS key. */
  k: string;
  /** The reaction exists but adds nothing: used up this turn, or resting in the practice duel. */
  locked: boolean;
  /** The reaction works at half strength. */
  weak: boolean;
  name: string; text: string;
  damage: number; hurt: number;
  /** `hurt` as the separate blows it lands in: several hits, or what a power adds. Only for the screen. */
  blows: Blow[];
  block: number; draw: number;
  cost: number;
  /** Actions given back by relics. */
  actions: number;
  atk: number; armour: number;
  burn: number; magma: number; freeze: boolean;
  /** What waits for the next Fire card after this one. */
  primed: number;
  heal: number;
  /** Points added to the hero's meter, and whether it is emptied first. */
  meter: number; spends: boolean;
  /** Damage thorns throw back. */
  thorns: number;
  mark: Element | null;
  /** What waits for the enemy's next attack after this card. */
  dull: Dull | null;
  power: Power | null;
  /** What this card adds to what enemies take when they attack you. */
  answer: number;
  inert: boolean;
  /** Takes the element off you. 'mixed' when the card's own is another, which counts as a mixed reaction. */
  wash: '' | 'plain' | 'mixed';
  /** What happens to the enemy you are not aiming at. */
  side: Side | null;
}
export interface Blow { amount: number; element: Element }
export type Side = Pick<Outcome, 'k' | 'name' | 'weak' | 'damage' | 'hurt' | 'blows' | 'atk' | 'armour' | 'burn' | 'magma' | 'freeze' | 'thorns' | 'mark' | 'dull'> & { hit: boolean };

export const trait = <T extends Trait['t']>(s: Pick<Foe, 'enemy'>, t: T) =>
  ENEMIES[s.enemy]!.traits.find((x): x is Extract<Trait, { t: T }> => x.t === t);
/** The hero's rule, if it is of this kind. */
export const rule = <T extends HeroRule['t']>(s: Combat, t: T) => { const r = s.hero ? HEROES[s.hero]!.rule : null; return r?.t === t ? r as Extract<HeroRule, { t: T }> : undefined; };
const has = (s: Pick<Combat, 'relics'>, relic: string) => s.relics.includes(relic);
export const count = (s: Combat, p: Power) => s.powers.filter(x => x === p).length;
/** How much of a mixed reaction is left right now: 1, a half or 0. Smother skips the half. */
export function strength(s: Combat, k: string): number {
  if (!k || k === 'same') return 1;
  if (!s.hero) return s.locks[k] === s.turn ? 0 : 1;
  if (has(s, 'saints-hourglass')) return 1;
  const used = s.fresh.filter(x => x === k).length;
  return FADE[Math.min(FADE.length - 1, used && trait(s, 'smother') ? FADE.length : used)]!;
}
/** The mixed reactions that rest this turn. Only in the practice duel. */
export const resting = (s: Combat) => (s.hero ? [] : Object.keys(REACTIONS).filter(k => !strength(s, k)));
export const burnDamage = (s: Pick<Combat, 'relics'>) => BURN + (has(s, 'ashen-quill') ? 4 : 0);
/** What Vaporize multiplies damage by. Some cards bring a higher number of their own. */
const vapor = (s: Pick<Combat, 'relics'>, own = 2) => own + (has(s, 'boiling-censer') ? 1 : 0);
/** What Mist takes off an attack at full strength. */
const mist = (s: Pick<Combat, 'relics'>) => 7 + (has(s, 'fog-lantern') ? 3 : 0);
/** What the next Resonance adds. */
export const resonance = (s: Pick<Combat, 'relics' | 'resonances'>) => 5 + (has(s, 'saints-knuckle') ? 5 : 0) + (has(s, 'worn-psalter') ? 5 * (s.resonances + 1) : 0);
/** A reaction's text with the relics, and the card's own rules, counted in. */
export function reactionText(s: Pick<Combat, 'relics'>, k: string, weak = false, own = 2): string {
  const r = REACTIONS[k]!, times = vapor(s, own);
  if (k === '01' && times > 2) return weak ? `+${50 * (times - 1)}% damage.` : `×${times} damage.`;
  if (k === '04') return (weak ? r.weak : r.text).replace(/\d+/, String(weak ? Math.ceil(mist(s) / 2) : mist(s)));
  return weak ? r.weak : k === '14' ? r.text.replace(String(BURN), String(burnDamage(s))) : r.text;
}
/** What Sooty Veil takes off the attacks of a burning enemy. */
const veiled = (s: Pick<Combat, 'relics'>, turns: number) => (turns > 0 && has(s, 'sooty-veil') ? 5 : 0);

/** Living enemies, front to back. */
export const foes = (s: Combat): Foe[] => (s.other ? [s, s.other] : [s]).sort((a, b) => a.slot - b.slot);
const at = (s: Combat, slot: number): Foe | null => (s.slot === slot ? s : s.other?.slot === slot ? s.other : null);
const swap = (s: Combat): Combat => ({ ...s, ...foeOf(s.other!), other: foeOf(s) });
/** Targets the enemy in a slot. Returns the same state if there is nothing to change. */
export const aim = (s: Combat, slot: number): Combat => (!s.over && s.other?.slot === slot ? swap(s) : s);

const clone = (s: Combat): Combat => ({
  ...s, other: s.other && { ...s.other }, hand: [...s.hand], pile: [...s.pile], used: [...s.used], gone: [...s.gone],
  locks: { ...s.locks }, fresh: [...s.fresh], played: [...s.played], powers: [...s.powers], made: { ...s.made }, rng: { ...s.rng }, soon: { ...s.soon }, answer: [...s.answer], grown: { ...s.grown },
});

function drawCards(s: Combat, n: number) {
  while (n-- > 0 && s.hand.length < HAND_MAX) {
    if (!s.pile.length) { s.pile = shuffle(s.rng, s.used); s.used = []; }
    if (!s.pile.length) return;
    s.hand.push(s.pile.pop()!);
  }
}

/** What Burn and Magma take from an enemy at the end of this turn. */
const dot = (s: Combat, f: Foe) => (f.burn ? burnDamage(s) : 0) + f.magma;
/** What an enemy does on a turn. */
/** A boss that has just changed is drawn before its new list has begun: that shows its first move. */
const intentOn = (f: Pick<Foe, 'enemy' | 'since'>, turn: number) => { const { intents } = ENEMIES[f.enemy]!; return intents[Math.max(0, turn - (f.since ?? 1)) % intents.length]!; };
/** This turn it leaves you alone and does something else. Nothing can turn that into an attack. */
export const quiet = (s: Combat, f: Foe = s) => !intentOn(f, s.turn)[0];
/** What an enemy attacks for on a turn, as things stand. */
function attackOn(s: Pick<Combat, 'relics'>, f: Pick<Foe, 'enemy' | 'might' | 'enraged' | 'since'>, turn: number) {
  const { intents, rise, ramp = 0 } = ENEMIES[f.enemy]!, atk = intentOn(f, turn)[0];
  // Broken Oar weakens the first attack, whichever turn it comes on.
  const oar = has(s, 'broken-oar') && !f.since && intents.findIndex(x => x[0]) === turn - 1 ? 7 : 0;
  return atk && Math.max(0, atk + f.might + (turn - 1) * rise + Math.floor((turn - 1) / intents.length) * ramp + (f.enraged ? trait(f, 'enrage')?.attack ?? 0 : 0) - oar);
}
/** An attack with what was taken off it beforehand: half of it at most, or a few quiet turns would leave nothing to defend against. */
const dulled = (atk: number, dull?: Dull | null) => (dull ? Math.max(Math.floor(atk / 2), Math.floor(atk * dull.keep) - dull.cut) : atk);
/** Whether nothing more can be taken off its next attack before it comes. */
export const halved = (s: Combat, f: Foe = s) => !!f.dull && nextAttack(s, f) <= Math.floor(nextAttack(s, f, true) / 2);
/** What was taken off an enemy's next attack, in words for its symbol: the points if it attacks next turn, or how much in general. */
export function dullness(s: Combat, f: Foe = s): string {
  if (!f.dull) return '';
  const less = nextAttack(s, f, true) - nextAttack(s, f), { keep, cut } = f.dull;
  return less ? `−${less}` : [keep < 1 ? `−${Math.round(Math.min(0.5, 1 - keep) * 100)}%` : '', cut ? `−${cut}` : ''].filter(Boolean).join(' ');
}
/** The turn from which a boss's second list counts. It opens quietly, but never gives you two quiet turns in a row. */
const opens = (s: Combat, f: Foe) => (quiet(s, f) && !ENEMIES[trait(f, 'second')!.becomes]!.intents[0]![0] ? s.turn : s.turn + 1);
/** Next turn's attack, if nothing more happens this turn. `whole` leaves out what Mist, Burn and the like take off it. */
export function nextAttack(s: Combat, f: Foe = s, whole = false) {
  const half = f.foe - dot(s, f) <= f.foeMax / 2, form = trait(f, 'second'), grow = f.frozen ? 0 : special(s, f).grow ?? 0;
  const atk = attackOn(s, { enemy: form && half ? form.becomes : f.enemy, might: f.might + grow, enraged: f.enraged || half, since: form && half ? opens(s, f) : f.since }, s.turn + 1);
  return whole ? atk : Math.max(0, dulled(atk, f.dull) - veiled(s, f.burn - 1));
}
/** An attack as it will land: harder while an element is on you. */
export const blow = (s: Combat, atk: number, branded = s.brand !== null) => (atk && branded ? atk + BRANDED : atk);
/** Turns left before the next wave; 0 means it comes at the end of this one. */
export const waveIn = (s: Combat) => (s.tide ? s.tide.every - 1 - ((s.turn - 1) % s.tide.every) : null);

function planFoe(s: Combat, f: Foe) {
  f.atk = attackOn(s, f, s.turn);
  // What was taken off it earlier lasts for one attack, whenever that comes.
  if (!quiet(s, f)) { f.atk = Math.max(0, dulled(f.atk, f.dull) - veiled(s, f.burn)); f.dull = null; }
  f.guard = intentOn(f, s.turn)[1];
  f.frozen = false;
  f.toll = f.tollCycle.length ? f.tollCycle[(s.turn - 1) % f.tollCycle.length]! : null;
}
/** Nothing waiting for the next turn. */
export const LATER: Combat['soon'] = { block: 0, draw: 0, actions: 0 };
function planTurn(s: Combat) {
  foes(s).forEach(f => planFoe(s, f));
  s.left = Math.max(1, s.actions + count(s, 'storm') - s.sapped + (s.turn === 1 && has(s, 'fifth-candle') ? 1 : 0));
  s.sapped = 0;
  if (!count(s, 'bedrock')) s.shield = has(s, 'salt-ward') ? Math.min(10, s.shield) : 0;
  s.meter = Math.min(finisher(s)?.links ?? 0, s.meter + count(s, 'road'));
  s.fresh = []; s.played = []; s.reactions = 0; s.resonances = 0; s.primed = 0; s.answer = [];
  // Cards for next turn have been drawn by now.
  s.left += s.soon.actions; s.shield += s.soon.block; s.soon = { ...LATER };
}

export interface CombatSetup {
  /** Key into FIGHTS. */
  enemy: string; hp: number; maxHp: number; deck: CardInst[]; relics: string[]; seed: number;
  /** Multiplies enemy health, and adds to its attacks. */
  scale?: number; might?: number;
  lifelines?: number;
  hero?: string;
  tide?: Combat['tide'];
}

function blank(o: CombatSetup): Combat {
  const more = ['drowned-crown', 'cursed-lantern', 'hollow-idol'].filter(id => o.relics.includes(id)).length, rng = { s: o.seed };
  const make = (id: string, slot: number): Foe => {
    const foeMax = Math.round(ENEMIES[id]!.hp * (o.scale ?? 1)), key = { enemy: id };
    return {
      enemy: id, slot, foe: foeMax, foeMax, might: (o.might ?? 0) + (o.relics.includes('cursed-lantern') ? 3 : 0),
      armour: trait(key, 'plate')?.armour ?? 0, mark: trait(key, 'remark')?.opens ?? null, atk: 0, guard: 0, frozen: false, burn: 0, magma: 0,
      thawed: !!o.hero && ENEMIES[id]!.kind === 'boss', toll: null, tollCycle: trait(key, 'toll') ? shuffle(rng, [...new Set(o.deck.map(stats).filter(c => !c.inert).map(c => c.element))]) : [], enraged: false, reborn: false,
    };
  };
  const [front, back] = FIGHTS[o.enemy]!.enemies.map(make);
  return {
    ...front!, other: back ?? null, fight: o.enemy, hero: o.hero ?? null, meter: 0, hp: o.hp, maxHp: o.maxHp,
    actions: PACE.actions + more, handSize: PACE.hand + (o.relics.includes('ninth-bell') ? 2 : 0) - (o.relics.includes('boiling-censer') ? 1 : 0), fresh: [], powers: [], sapped: 0, gritted: 0, lifelines: o.lifelines ?? 0,
    shield: 0, turn: 1, left: 0, hand: [], pile: [], used: [], gone: [], kept: null, locks: {}, played: [], reactions: 0, totalReactions: 0, resonances: 0, primed: 0, soon: { ...LATER }, answer: [], grown: {},
    relics: [...o.relics], rng, over: null, brand: null, made: {}, tide: o.tide ?? null,
  };
}

export function startCombat(o: CombatSetup): Combat {
  const s = blank(o);
  s.pile = shuffle(s.rng, [...o.deck]);
  drawCards(s, s.handSize + (has(s, 'gull-feather') ? 2 : 0));
  planTurn(s);
  if (has(s, 'tide-pearl')) s.shield += 8;
  return s;
}

/** The prototype's fight: a fixed opening hand and its 18-card deck. */
const DUEL = ['tidal-fist', 'flame-wave', 'ice-guard', 'sky-talon', 'gale-step', 'rock-wall', 'water-veil', 'foxfire', 'icicle-lance', 'storm-ward', 'wind-cutter', 'fault-line'];
export function startDuel(seed: number): Combat {
  const make = (i: number, uid: number): CardInst => ({ uid, id: DUEL[i]!, up: false });
  const s = blank({ enemy: 'heron-duel', hp: 55, maxHp: 55, deck: [], relics: [], seed });
  s.hand = [0, 1, 2, 3, 4, 5].map(make);
  s.pile = shuffle(s.rng, [6, 7, 8, 9, 10, 11, 0, 1, 3, 5, 2, 4].map((c, i) => make(c, i + 6)));
  planTurn(s);
  return s;
}

/** The points taken off an enemy's attack: this turn's, or its next one on a turn without. */
export const lowered = (s: Combat, f: Foe = s) => Math.max(0, quiet(s, f) ? nextAttack(s, f, true) - nextAttack(s, f) : attackOn(s, f, s.turn) - f.atk);
/** Splits what an enemy really loses over the blows of a card, in the same proportions. */
function share(hurt: number, blows: Blow[]): Blow[] {
  const whole = blows.reduce((n, x) => n + x.amount, 0);
  let sum = 0;
  return blows.map(x => { const from = Math.round(hurt * sum / whole); sum += x.amount; return { ...x, amount: Math.round(hurt * sum / whole) - from }; }).filter(x => x.amount > 0);
}

/** What a card costs right now: some take every action you have left. */
export const costOf = (s: Combat, c: CardInst) => (stats(c).all ? s.left : stats(c).cost);
/** A card's own damage and Block, with what it has gained from being played in this fight. */
export function grown(s: Combat, inst: CardInst) {
  const c = stats(inst), n = s.grown[inst.uid] ?? 0;
  return { damage: c.damage + c.growDamage * n, block: c.block + c.growBlock * n };
}

/** One card against the targeted enemy. */
function strike(s: Combat, inst: CardInst): Outcome {
  const c = stats(inst), m = c.element;
  let k = c.inert || s.mark === null ? '' : s.mark === m ? 'same' : pairKey(s.mark, m);
  const label = c.inert ? 'No element' : REACTIONS[k]?.name ?? (k ? 'Resonance' : `Apply ${ELEMENTS[m]}`);
  const power = strength(s, k), locked = !power, weak = !locked && power < 1, part = (n: number) => Math.ceil(n * power);
  if (locked) k = '';
  const mixed = k !== '' && k !== 'same';
  // The card's own numbers first, so Vaporize doubles all of them.
  const bonuses: Bonus[] = [...(mixed ? [c.onReact] : []), ...(k === 'same' ? [c.onSame] : []), ...(s.played.length ? [] : [c.opener]), ...(lowered(s) || s.frozen ? [c.onLow] : []), ...(s.burn || (!locked && k === '14') ? [c.onBurn] : [])];
  const add = (key: keyof Bonus) => bonuses.reduce((n, x) => n + (x[key] ?? 0), 0) + s.meter * (c.spend?.[key] ?? 0);
  const own = grown(s, inst), cost = costOf(s, inst), low = lowered(s), strikes = c.all ? cost : c.hits + (c.echo ? s.reactions : 0);
  let d = own.damage + c.perCard * s.played.length + add('damage') + c.perReaction * s.reactions + Math.floor((s.shield + c.block) * c.blockDamage);
  if (d && !c.inert) d += s.meter * (rule(s, 'chain')?.damage ?? 0);
  const lit = d > 0 && m === 1 && !c.inert;
  if (lit) d += 10 * count(s, 'pyre') + s.primed;
  if (d && cost > 1 && has(s, 'iron-keel')) d += 7;
  if (d && (low || s.frozen)) d += 6 * count(s, 'brittle');
  d = (d + c.steal * low) * strikes;
  let b = own.block + add('block') + (c.double ? s.shield : 0), x = c.draw + add('draw'), a = s.atk, z = s.armour, burn = 0, magma = 0, freeze = c.freeze;
  // On a turn without an attack, whatever would weaken it waits for the next one.
  const idle = quiet(s), dull: Dull = { keep: 1, cut: 0, ...s.dull };
  const keep = (part: number) => { a = Math.floor(a * part); dull.keep *= part; }, less = (n: number) => { a -= n; dull.cut += n; };
  switch (k) {
    case 'same':
      d += resonance(s);
      if (!s.resonances && has(s, 'cracked-bell')) x++;
      break;
    case '01': d = Math.floor(d * (1 + power * (vapor(s, c.vapor) - 1))); break;
    case '02': if (weak) keep(s.thawed ? 0.75 : 0.5); else freeze = true; break;
    case '03': d += part(8); break;
    case '04': less(part(mist(s))); break;
    case '05': b += part(8); break;
    case '12': z = weak ? Math.floor(z / 2) : 0; d += part(6); break;
    case '13': d += part(11); break;
    case '14': burn = weak ? s.burn + 1 : 2; break;
    case '15': magma = part(10); break;
    case '23': d += part(13); break;
    case '24': keep(weak ? 0.75 : 0.5); break;
    case '25': b += part(10); break;
    case '34': x += part(2); break;
    case '35': b += part(6); d += part(4); break;
    case '45': less(part(5)); x++; break;
  }
  if (mixed) {
    b += 3 * count(s, 'current') + (has(s, 'wax-seal') ? 2 : 0);
    if (!s.reactions && has(s, 'mirror-shard')) d += 6;
    if (!s.reactions && has(s, 'saints-hourglass')) x++;
  }
  if (k === 'same' && has(s, 'choir-mask')) b += 4;
  const third = !c.inert && s.played.length === 2 ? count(s, 'breath') : 0;
  if (freeze && s.thawed) { freeze = false; keep(0.5); }
  less(c.weaken);
  // Only what was taken off before this card: with its own reaction doubled too, one card on an Ice mark would stop any blow.
  if (c.calm) less(low);
  // Wildfire refreshes Burn to two turns; cards that burn stack on top, and others make use of it.
  let fire = (Math.max(s.burn, burn) + c.burn + add('burn')) * c.fan;
  if (!idle && !s.burn) a -= veiled(s, fire);
  a = Math.max(0, a);
  const blows: Blow[] = Array.from({ length: d ? strikes : 0 }, () => ({ amount: d / strikes, element: m })), also = (amount: number, element: Element) => { if (amount) { d += amount; blows.push({ amount, element }); } };
  if (c.ignite) { also(fire * burnDamage(s), 1); fire = c.ember; }
  if (mixed && fire) also(burnDamage(s) * count(s, 'hymn'), 1);
  also(Math.max(0, idle ? nextAttack(s) - nextAttack(s, { ...foeOf(s), dull, burn: fire }) : s.atk - a) * count(s, 'howl'), 4);
  if (!c.inert) {
    if (s.toll === m) a += trait(s, 'toll')!.attack;
    if (k === 'same') a += trait(s, 'grudge')?.attack ?? 0;
  }
  a = idle ? 0 : a + (trait(s, 'restless')?.attack ?? 0);
  if (d) d += (trait(s, 'crack')?.damage ?? 0) * s.reactions;
  if (trait(s, 'resist')?.element === m || shifted(s, s.turn) === m) d = Math.floor(d / 2);
  if (trait(s, 'weak')?.element === m) d = Math.floor(d * 1.5);
  const shell = trait(s, 'shell');
  if (shell && !mixed) d = Math.min(d, shell.cap);
  if (trait(s, 'veil') && !s.played.length) d = 0;
  if (s.other && trait(s.other, 'guard')) d = Math.floor(d / 2);
  return {
    element: m, k, locked, weak,
    name: locked ? `${label} ${s.hero ? 'spent' : 'rests'}` : label,
    text: (c.inert ? 'Leaves no mark.' : locked ? (s.hero ? 'Used up this turn.' : 'No bonus this turn.') : (k === '01' && !c.damage && !c.blockDamage ? 'No damage to double.' : k === '02' && s.frozen ? 'Already frozen.' : k === 'same' ? `+${resonance(s)} damage.` : k ? reactionText(s, k === '02' && s.thawed ? '24' : k, weak, c.vapor) : `Leaves ${ELEMENTS[m]} on the enemy.`)).replace('its attack', idle ? 'its next attack' : 'its attack'),
    damage: d, hurt: Math.max(0, d - z), blows: share(Math.max(0, d - z), blows), block: b,
    draw: Math.min(HAND_MAX + 1 - s.hand.length, x),
    cost, actions: c.gain + third + (k === 'same' && !s.resonances ? count(s, 'kata') : 0) + (mixed && has(s, 'storm-glass') && (s.totalReactions + 1) % 3 === 0 ? 1 : 0),
    atk: a, armour: Math.max(0, z - d),
    burn: fire, primed: (lit ? 0 : s.primed) + c.prime, magma: s.magma + magma, freeze,
    heal: Math.min(c.heal, s.maxHp - s.hp), meter: c.meter + add('meter'), spends: !!c.spend, thorns: d > 0 ? trait(s, 'thorns')?.damage ?? 0 : 0,
    mark: c.inert ? s.mark : mixed && trait(s, 'fizzle') ? null : c.linger && s.mark !== null ? s.mark : m,
    dull: idle && (dull.cut || dull.keep < 1) ? dull : null,
    power: c.power, answer: c.answer, inert: c.inert, wash: '', side: null,
  };
}
/** The element a shifting enemy resists on a given turn. */
export const shifted = (f: Pick<Foe, 'enemy'>, turn: number): Element | null => { const t = trait(f, 'shift'); return t ? t.cycle[(turn - 1) % t.cycle.length]! : null; };

export function resolve(s: Combat, inst: CardInst): Outcome {
  const out = land(s, inst);
  if (rule(s, 'chain')) out.meter += whole(s, out);
  if (s.brand === null || out.inert || out.block <= 0) return out;
  out.wash = out.element === s.brand ? 'plain' : 'mixed';
  if (out.wash === 'mixed') {
    const before = [out.k, out.side?.k ?? ''].filter(k => k && k !== 'same').length;
    if (rule(s, 'chain')) out.meter++;
    if (has(s, 'storm-glass') && (s.totalReactions + before + 1) % 3 === 0) out.actions++;
  }
  return out;
}
/** One card against everyone it touches. */
function land(s: Combat, inst: CardInst): Outcome {
  const out = strike(s, inst), o = s.other;
  if (!o) return out;
  const c = stats(inst);
  if (c.sweep) {
    const side = strike(swap(s), inst), own = s.played.length ? {} : c.opener, mixed = (k: string) => k !== '' && k !== 'same';
    out.side = { ...side, hit: true };
    // The card's own Block and draw count once; what the second reaction adds counts too.
    out.block += side.block - c.block - (own.block ?? 0) - s.meter * (c.spend?.block ?? 0);
    out.meter += side.meter - c.meter - (own.meter ?? 0);
    out.draw = Math.min(HAND_MAX + 1 - s.hand.length, out.draw + Math.max(0, side.draw - c.draw - (own.draw ?? 0)));
    if (side.k === 'same' && out.k !== 'same' && !s.resonances) out.actions += count(s, 'kata');
    if (mixed(side.k) && has(s, 'storm-glass') && (s.totalReactions + (mixed(out.k) ? 2 : 1)) % 3 === 0) out.actions++;
  }
  else {
    // Even an enemy you don't aim at hears the bell, counts your cards, and may share a mark.
    const heard = !out.inert && o.toll === out.element ? trait(o, 'toll')!.attack : 0, bond = !out.inert && (trait(s, 'bond') || trait(o, 'bond'));
    out.side = {
      hit: false, k: '', name: '', weak: false, damage: 0, hurt: 0, blows: [], atk: quiet(s, o) ? 0 : o.atk + heard + (trait(o, 'restless')?.attack ?? 0), armour: o.armour,
      burn: o.burn, magma: o.magma, freeze: false, thorns: 0, mark: bond ? out.mark : o.mark, dull: o.dull ?? null,
    };
  }
  return out;
}

/** The mixed reaction a card would set off right now, and the mark it needs. `spent` when it would, but has nothing left this turn, `weak` when half of it is. A card that hits everyone may find it on the other enemy. */
export function wouldReact(s: Combat, inst: CardInst): { mark: Element; name: string; weak: boolean; spent: boolean } | null {
  const r = resolve(s, inst), mixed = (k: string) => k !== '' && k !== 'same';
  if (mixed(r.k)) return { mark: s.mark!, name: r.name, weak: r.weak, spent: false };
  if (r.side?.hit && mixed(r.side.k)) return { mark: s.other!.mark!, name: r.side.name, weak: r.side.weak, spent: false };
  return r.locked ? { mark: s.mark!, name: r.name, weak: false, spent: true } : null;
}

/** The part of an attack that Block can't stop. */
export const pierce = (f: Pick<Foe, 'enemy'>, atk: number) => Math.min(atk, trait(f, 'pierce')?.attack ?? 0);

/** What the enemies' turn will cost you, optionally after playing a card. */
export function forecast(s: Combat, r?: Outcome) {
  const back = s.answer.reduce((n, x) => n + x.amount, 0) + (r?.answer ?? 0);
  const all = [{ f: s as Foe, r: r as Side | undefined }, ...(s.other ? [{ f: s.other, r: r?.side ?? undefined }] : [])].map(({ f, r }) => {
    const burn = r ? r.burn : f.burn, magma = r ? r.magma : f.magma, dot = (burn ? burnDamage(s) : 0) + magma;
    const atk = quiet(s, f) ? 0 : r ? r.atk : f.atk, still = f.frozen || !!r?.freeze, left = trait(f, 'rebirth') && !f.reborn ? Infinity : f.foe - (r?.hurt ?? 0) - dot;
    // `falls`: its own attack is the end of it, because you hit back.
    return { f, atk, still, dies: left <= 0, falls: !still && atk > 0 && left <= back };
  });
  const active = all.filter(x => !x.still && !x.dies);
  const branded = s.brand !== null && !r?.wash;
  const raw = active.reduce((n, x) => n + blow(s, x.atk, branded) + (x.atk && all.some(y => y !== x && (y.dies || (y.falls && y.f.slot < x.f.slot))) ? trait(x.f, 'mourn')?.attack ?? 0 : 0), 0);
  // Block after thorns have bitten into it, plus what Rime Plate adds at turn end.
  const rime = 5 * (count(s, 'rime') + (r && r.power === 'rime' ? 1 : 0));
  const block = Math.max(0, s.shield + (r?.block ?? 0) - (r?.thorns ?? 0) - (r?.side?.thorns ?? 0)) + rime;
  const through = active.reduce((n, x) => n + pierce(x.f, blow(s, x.atk, branded)), 0);
  return { raw, block, lost: through + Math.max(0, raw - through - block), attacks: active.some(x => !quiet(s, x.f)) };
}

/** Deals with enemies at 0 HP: some return, some leave their partner alone, and the last one ends the fight. */
function settle(s: Combat): CombatEvent[] {
  const events: CombatEvent[] = [];
  for (const f of foes(s)) {
    if (f.foe) continue;
    const again = trait(f, 'rebirth');
    if (again && !f.reborn) { f.reborn = true; f.foe = Math.round(f.foeMax * again.part); f.mark = null; events.push({ t: 'rebirth', slot: f.slot }); }
  }
  const dead = foes(s).filter(f => !f.foe).map(f => f.slot);
  if (!dead.length) return events;
  if (dead.length === foes(s).length) { s.other = null; s.over = 'win'; return events; }
  if (s.slot === dead[0]) Object.assign(s, foeOf(s.other!));
  s.other = null;
  const grief = trait(s, 'mourn')?.attack ?? 0;
  s.might += grief;
  if (s.atk) s.atk += grief;
  return [...events, { t: 'fall', slot: dead[0]! }];
}
/** Takes HP, spending a lifeline instead of dying. Returns true if one was used. */
function wound(s: Combat, n: number): boolean {
  s.hp = Math.max(0, s.hp - n);
  if (s.hp) return false;
  if (!s.lifelines) { s.over = 'loss'; return false; }
  s.lifelines--; s.hp = Math.max(1, Math.floor(s.maxHp * 0.3));
  return true;
}

export const affordable = (s: Combat, c: CardInst) => costOf(s, c) <= s.left && (s.left > 0 || !stats(c).all);
export const canPlay = (s: Combat, uid: number) => !s.over && s.hand.some(c => c.uid === uid && affordable(s, c));

const react = (s: Combat) => { s.reactions++; s.totalReactions++; };
/** How many new reactions a card causes: mixed ones at full strength, and the first Resonance of the turn. The same one on two enemies counts once. */
const whole = (s: Combat, r: Outcome) => new Set([r.k, r.side?.hit ? r.side.k : ''].filter(k => (k === 'same' ? !s.fresh.includes(k) : k && strength(s, k) === 1))).size;
/** The hero's meter after a card. */
export const meterAfter = (s: Combat, r: Outcome) => Math.min(finisher(s)?.links ?? 0, (r.spends ? 0 : s.meter) + r.meter);
export const finisher = (s: Combat) => (s.hero ? HEROES[s.hero]!.finisher : undefined);
export const finisherReady = (s: Combat) => { const f = finisher(s); return !!f && !s.over && s.meter >= f.links; };
/** The hero's finisher. Costs nothing, hits every enemy past its rules and armor, and brings every reaction back to full strength. */
export function unleash(prev: Combat): Step[] {
  if (!finisherReady(prev)) return [];
  const s = clone(prev), amount = finisher(s)!.damage, hits = foes(s).map(f => ({ slot: f.slot, amount: Math.min(f.foe, amount) }));
  for (const f of foes(s)) f.foe = Math.max(0, f.foe - amount);
  s.meter = 0; s.fresh = [];
  const events = settle(s);
  if (s.over) events.push({ t: s.over });
  return [{ t: 'finisher', hits } as CombatEvent, ...events].map(e => ({ e, s }));
}

export function playCard(prev: Combat, uid: number): Step[] {
  if (!canPlay(prev, uid)) return [];
  const s = clone(prev), i = s.hand.findIndex(c => c.uid === uid), card = s.hand[i]!, r = resolve(s, card);
  s.left += r.actions - r.cost;
  if (s.kept === uid) s.kept = null;
  s.hand.splice(i, 1);
  (stats(card).once || r.power ? s.gone : s.used).push(card);
  if (r.power) s.powers.push(r.power);
  s.shield += r.block;
  s.meter = meterAfter(s, r);
  for (const [f, x] of [[s, r], [s.other, r.side]] as [Foe | null, Side | null][]) if (f && x) {
    f.armour = x.armour; f.atk = x.atk; f.foe = Math.max(0, f.foe - x.hurt); f.mark = x.mark; f.burn = x.burn; f.magma = x.magma; f.dull = x.dull;
    if (x.freeze) { f.frozen = true; if (s.hero) f.thawed = true; }
    if (x.k === 'same') f.might += trait(f, 'grudge')?.attack ?? 0;
  }
  if (!stats(card).inert) s.played.push(r.element);
  s.hp = Math.min(s.maxHp, s.hp + r.heal);
  drawCards(s, r.draw);
  if (r.k === 'same' || (r.side?.hit && r.side.k === 'same')) s.resonances++;
  s.primed = r.primed;
  const c = stats(card), before = foes(s).length;
  if (c.renew) s.fresh = [];
  if (c.answer) s.answer.push({ amount: c.answer, element: c.element });
  if (c.growDamage || c.growBlock) s.grown[uid] = (s.grown[uid] ?? 0) + 1;
  for (const key of ['block', 'draw', 'actions'] as const) s.soon[key] += c.next[key] ?? 0;
  // Hitting two marks at once can cause two reactions, even the same one twice.
  const set = [r.k, r.side?.k ?? ''].filter(k => k && k !== 'same');
  for (const k of set) { react(s); s.made[k] = (s.made[k] ?? 0) + 1; }
  for (const k of new Set(set)) { if (!s.hero) s.locks[k] = s.turn + 1; s.fresh.push(k); }
  // Resonance never fades, but only the first one is new.
  if (s.hero && (r.k === 'same' || (r.side?.hit && r.side.k === 'same'))) s.fresh.push('same');
  if (r.wash) { s.brand = null; if (r.wash === 'mixed') react(s); }
  const events = settle(s);
  if (c.feast && (s.over === 'win' || foes(s).length < before)) { s.maxHp += c.feast; s.hp += c.feast; }
  const bite = r.thorns + (r.side?.thorns ?? 0);
  if (!s.over) {
    const through = Math.max(0, bite - s.shield);
    s.shield = Math.max(0, s.shield - bite);
    if (through && wound(s, through)) events.push({ t: 'saved' });
  }
  if (s.over) events.push({ t: s.over });
  return [{ t: 'play', card, out: r } as CombatEvent, ...events].map(e => ({ e, s }));
}

export function toggleKeep(prev: Combat, uid: number): Combat {
  if (prev.over || !prev.hand.some(c => c.uid === uid)) return prev;
  return { ...prev, kept: prev.kept === uid ? null : uid };
}

/** What an enemy will do besides attacking and armouring this turn. */
export const special = (s: Combat, f: Foe = s): Special => intentOn(f, s.turn)[2] ?? {};

export function endTurn(prev: Combat): Step[] {
  if (prev.over) return [];
  const steps: Step[] = [];
  let s = clone(prev);
  const push = (e: CombatEvent) => { steps.push({ e, s }); s = clone(s); };
  const slots = () => foes(s).map(f => f.slot);
  for (const f of foes(s)) if (!trait(f, 'plate')) f.armour = 0;
  s.shield += 5 * count(s, 'rime');
  for (const slot of slots()) {
    const f = at(s, slot);
    if (!f) continue;
    const amount = dot(s, f);
    if (!amount) continue;
    f.foe = Math.max(0, f.foe - amount);
    if (f.burn) f.burn--;
    f.magma = 0;
    const events = settle(s);
    push({ t: 'dot', slot, amount });
    if (s.over) { push({ t: 'win' }); return steps; }
    events.forEach(push);
  }
  // Attacks leave their mark on you once everyone has moved, so what you were told to expect stays true.
  const branded = s.brand !== null, changing = foes(s).filter(f => trait(f, 'second') && f.foe <= f.foeMax / 2).map(f => f.slot);
  let left: { slot: number; mark: Element } | null = null;
  for (const slot of slots()) {
    // `s` is copied after every event, so the enemy has to be looked up again each time.
    const f = () => at(s, slot)!;
    if (f().frozen) { push({ t: 'frozen', slot }); continue; }
    const rests = quiet(s, f()), raw = rests ? 0 : blow(s, f().atk, branded), stopped = Math.min(s.shield, raw - pierce(f(), raw)), loss = raw - stopped, saved = wound(s, loss);
    s.shield -= stopped;
    f().armour = (trait(f(), 'plate') ? f().armour : 0) + f().guard;
    if (!rests) push({ t: 'attack', slot, raw, loss });
    if (s.over) { push({ t: 'loss' }); return steps; }
    if (saved) push({ t: 'saved' });
    if (!rests && raw && s.answer.length) {
      const blows = s.answer, amount = blows.reduce((n, x) => n + x.amount, 0);
      f().foe = Math.max(0, f().foe - amount);
      const events = settle(s);
      push({ t: 'answer', slot, amount, blows });
      if (s.over) { push({ t: 'win' }); return steps; }
      events.forEach(push);
      // An enemy that falls to it does nothing more.
      if (!at(s, slot)) continue;
    }
    const brand = trait(f(), 'brand');
    if (loss && brand) left = { slot, mark: brand.element };
    if (loss && trait(f(), 'leech')) { f().foe = Math.min(f().foeMax, f().foe + loss); push({ t: 'leech', slot, amount: loss }); }
    const what = special(s, f());
    if (Object.keys(what).length) {
      for (let i = 0; i < (what.grit ?? 0); i++) s.used.push({ uid: -1 - s.gritted++, id: 'grit', up: false });
      f().might += what.grow ?? 0;
      f().foe = Math.min(f().foeMax, f().foe + (what.heal ?? 0));
      s.sapped += what.sap ?? 0;
      if (what.mark !== undefined) left = { slot, mark: what.mark };
      if (!rests) push({ t: 'special', slot, what });
    }
    if (rests) push({ t: 'rest', slot, guard: f().guard, what });
    const mend = trait(f(), 'mend'), friend = foes(s).find(x => x.slot !== slot);
    if (mend && friend && friend.foe < friend.foeMax) {
      const amount = Math.min(mend.heal, friend.foeMax - friend.foe);
      friend.foe += amount; push({ t: 'mend', slot: friend.slot, amount });
    }
    const re = trait(f(), 'remark');
    if (re) { const mark = re.cycle[(s.turn - 1) % re.cycle.length]!; f().mark = mark; push({ t: 'remark', slot, mark }); }
  }
  if (left) { s.brand = left.mark; push({ t: 'brand', ...left }); }
  if (s.tide && !waveIn(s)) { const { mark } = s.tide; foes(s).forEach(f => (f.mark = mark)); s.brand = mark; push({ t: 'wave', mark }); }
  for (const slot of changing) { const f = at(s, slot); if (!f) continue; f.since = opens(s, f); f.enemy = trait(f, 'second')!.becomes; push({ t: 'second', slot }); }
  for (const slot of slots()) { const f = at(s, slot)!; if (!f.enraged && trait(f, 'enrage') && f.foe <= f.foeMax / 2) { f.enraged = true; push({ t: 'enrage', slot }); } }
  const saved = s.hand.filter(c => c.uid === s.kept);
  s.used.push(...s.hand.filter(c => c.uid !== s.kept));
  s.hand = saved; s.kept = null;
  drawCards(s, s.handSize - s.hand.length + s.soon.draw);
  s.turn++;
  planTurn(s);
  steps.push({ e: { t: 'turn' }, s });
  return steps;
}
