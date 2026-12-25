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
}
const foeOf = (f: Foe): Foe => ({
  enemy: f.enemy, slot: f.slot, foe: f.foe, foeMax: f.foeMax, might: f.might, armour: f.armour, mark: f.mark, atk: f.atk, guard: f.guard,
  frozen: f.frozen, thawed: f.thawed, burn: f.burn, magma: f.magma, toll: f.toll, tollCycle: f.tollCycle, enraged: f.enraged, reborn: f.reborn,
});

/** Everything about one fight. Plain JSON, so it can be saved at any moment. The targeted enemy's fields sit directly on it. */
export interface Combat extends Foe {
  /** The enemy you are not aiming at, if there is a living one. */
  other: Foe | null;
  /** Key into FIGHTS. */
  fight: string;
  /** Key into HEROES. Null in the practice duel, which has no hero rule. */
  hero: string | null;
  /** The hero's own number: Momentum for the Exile. */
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
  /** Mixed reactions used this turn, once for every card that did. */
  fresh: string[];
  /** Elements played this turn, in order. */
  played: Element[];
  /** Mixed reactions this turn, and over the whole fight. */
  reactions: number; totalReactions: number;
  resonances: number;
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
  /** Links broken towards the hero's finisher. */
  chain: number;
  /** How often each mixed reaction was used, for the collection. */
  made: Record<string, number>;
  /** The wave that comes back every few turns, if this fight has one. */
  tide: Pick<TideDef, 'name' | 'mark' | 'every'> | null;
  rng: Rng;
  over: 'win' | 'loss' | null;
}

export type CombatEvent =
  | { t: 'play'; card: CardInst; out: Outcome }
  // `slot` says which enemy it is about.
  | { t: 'dot'; slot: number; amount: number }
  | { t: 'attack'; slot: number; raw: number; loss: number }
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
  block: number; draw: number;
  cost: number;
  /** Actions given back by relics. */
  actions: number;
  atk: number; armour: number;
  burn: number; magma: number; freeze: boolean;
  heal: number;
  /** Points added to the hero's meter, and whether it is emptied first. */
  meter: number; spends: boolean;
  /** Damage thorns throw back, and HP the card itself costs. */
  thorns: number; selfHurt: number;
  mark: Element | null;
  power: Power | null;
  inert: boolean;
  /** Takes the element off you. 'mixed' when the card's own is another, which counts as a mixed reaction. */
  wash: '' | 'plain' | 'mixed';
  /** What happens to the enemy you are not aiming at. */
  side: Side | null;
}
export type Side = Pick<Outcome, 'k' | 'name' | 'weak' | 'damage' | 'hurt' | 'atk' | 'armour' | 'burn' | 'magma' | 'freeze' | 'thorns' | 'mark'> & { hit: boolean };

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
/** Wildfire's text with the relics counted in. */
export const burnText = (s: Pick<Combat, 'relics'>) => REACTIONS['14']!.text.replace(String(BURN), String(burnDamage(s)));

/** Living enemies, front to back. */
export const foes = (s: Combat): Foe[] => (s.other ? [s, s.other] : [s]).sort((a, b) => a.slot - b.slot);
const at = (s: Combat, slot: number): Foe | null => (s.slot === slot ? s : s.other?.slot === slot ? s.other : null);
const swap = (s: Combat): Combat => ({ ...s, ...foeOf(s.other!), other: foeOf(s) });
/** Targets the enemy in a slot. Returns the same state if there is nothing to change. */
export const aim = (s: Combat, slot: number): Combat => (!s.over && s.other?.slot === slot ? swap(s) : s);

const clone = (s: Combat): Combat => ({
  ...s, other: s.other && { ...s.other }, hand: [...s.hand], pile: [...s.pile], used: [...s.used], gone: [...s.gone],
  locks: { ...s.locks }, fresh: [...s.fresh], played: [...s.played], powers: [...s.powers], made: { ...s.made }, rng: { ...s.rng },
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
/** What an enemy attacks for on a turn, as things stand. */
function attackOn(f: Pick<Foe, 'enemy' | 'might' | 'enraged'>, turn: number) {
  const { intents, rise, ramp = 0 } = ENEMIES[f.enemy]!, atk = intents[(turn - 1) % intents.length]![0];
  return atk && atk + f.might + (turn - 1) * rise + Math.floor((turn - 1) / intents.length) * ramp + (f.enraged ? trait(f, 'enrage')?.attack ?? 0 : 0);
}
/** Next turn's attack, if nothing more happens this turn. */
export function nextAttack(s: Combat, f: Foe = s) {
  const half = f.foe - dot(s, f) <= f.foeMax / 2, form = trait(f, 'second'), grow = f.frozen ? 0 : special(s, f).grow ?? 0;
  return attackOn({ enemy: form && half ? form.becomes : f.enemy, might: f.might + grow, enraged: f.enraged || half }, s.turn + 1);
}
/** An attack as it will land: harder while an element is on you. */
export const blow = (s: Combat, atk: number, branded = s.brand !== null) => (atk && branded ? atk + BRANDED : atk);
/** Turns left before the next wave; 0 means it comes at the end of this one. */
export const waveIn = (s: Combat) => (s.tide ? s.tide.every - 1 - ((s.turn - 1) % s.tide.every) : null);

function planFoe(s: Combat, f: Foe) {
  const { intents } = ENEMIES[f.enemy]!;
  f.atk = attackOn(f, s.turn);
  f.guard = intents[(s.turn - 1) % intents.length]![1];
  if (s.turn === 1 && has(s, 'broken-oar')) f.atk = Math.max(0, f.atk - 7);
  f.frozen = false;
  f.toll = f.tollCycle.length ? f.tollCycle[(s.turn - 1) % f.tollCycle.length]! : null;
}
function planTurn(s: Combat) {
  foes(s).forEach(f => planFoe(s, f));
  s.left = Math.max(1, s.actions + count(s, 'storm') - s.sapped + (s.turn === 1 && has(s, 'fifth-candle') ? 1 : 0));
  s.sapped = 0;
  if (!count(s, 'bedrock')) s.shield = has(s, 'salt-ward') ? Math.min(10, s.shield) : 0;
  if (rule(s, 'momentum')) s.meter = Math.min(s.meter, 4 * count(s, 'road'));
  s.fresh = []; s.played = []; s.reactions = 0; s.resonances = 0;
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
    actions: PACE.actions + more, handSize: PACE.hand + (o.relics.includes('ninth-bell') ? 2 : 0), fresh: [], powers: [], sapped: 0, gritted: 0, lifelines: o.lifelines ?? 0,
    shield: 0, turn: 1, left: 0, hand: [], pile: [], used: [], gone: [], kept: null, locks: {}, played: [], reactions: 0, totalReactions: 0, resonances: 0,
    relics: [...o.relics], rng, over: null, brand: null, chain: 0, made: {}, tide: o.tide ?? null,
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

/** One card against the targeted enemy. */
function strike(s: Combat, inst: CardInst): Outcome {
  const c = stats(inst), m = c.element;
  let k = c.inert || s.mark === null ? '' : s.mark === m ? 'same' : pairKey(s.mark, m);
  const label = c.inert ? 'No element' : REACTIONS[k]?.name ?? (k ? 'Resonance' : `Apply ${ELEMENTS[m]}`);
  const power = strength(s, k), locked = !power, weak = !locked && power < 1, part = (n: number) => Math.ceil(n * power);
  if (locked) k = '';
  const mixed = k !== '' && k !== 'same';
  // The card's own numbers first, so Vaporise doubles all of them.
  const bonuses: Bonus[] = [...(mixed ? [c.onReact] : []), ...(k === 'same' ? [c.onSame] : []), ...(s.played.length ? [] : [c.opener])];
  const add = (key: keyof Bonus) => bonuses.reduce((n, x) => n + (x[key] ?? 0), 0) + s.meter * (c.spend?.[key] ?? 0);
  let d = c.damage + add('damage') + c.perReaction * s.reactions + c.streak * s.played.filter(e => e === m).length + Math.floor((s.shield + c.block) * c.blockDamage);
  if (d && !c.inert) d += s.meter * (rule(s, 'momentum')?.damage ?? 0);
  if (d && m === 1) d += 10 * count(s, 'pyre');
  if (d && c.cost > 1 && has(s, 'iron-keel')) d += 7;
  let b = c.block + add('block'), x = c.draw + add('draw'), a = s.atk, z = s.armour, burn = 0, magma = 0, freeze = c.freeze;
  switch (k) {
    case 'same':
      d += 5 + (has(s, 'saints-knuckle') ? 5 : 0);
      if (!s.resonances && has(s, 'cracked-bell')) x++;
      break;
    case '01': d = Math.floor(d * (1 + power)); break;
    case '02': if (weak) a = Math.floor(a * (s.thawed ? 0.75 : 0.5)); else freeze = true; break;
    case '03': d += part(8); break;
    case '04': a -= part(7); break;
    case '05': b += part(8); break;
    case '12': z = weak ? Math.floor(z / 2) : 0; d += part(6); break;
    case '13': d += part(11); break;
    case '14': burn = weak ? s.burn + 1 : 2; break;
    case '15': magma = part(10); break;
    case '23': d += part(13); break;
    case '24': a = Math.floor(a * (weak ? 0.75 : 0.5)); break;
    case '25': b += part(10); break;
    case '34': x += part(2); break;
    case '35': b += part(6); d += part(4); break;
    case '45': a -= part(5); x++; break;
  }
  if (mixed) {
    b += 4 * count(s, 'current') + (has(s, 'wax-seal') ? 2 : 0);
    if (!s.reactions && has(s, 'mirror-shard')) d += 6;
    if (!s.reactions && has(s, 'saints-hourglass')) x++;
  }
  if (k === 'same' && has(s, 'choir-mask')) b += 4;
  const third = !c.inert && s.played.length === 2 ? count(s, 'breath') : 0;
  x += third;
  if (freeze && s.thawed) { freeze = false; a = Math.floor(a / 2); }
  a = Math.max(0, a - c.weaken);
  if (!c.inert) {
    if (s.toll === m) a += trait(s, 'toll')!.attack;
    if (k === 'same') a += trait(s, 'grudge')?.attack ?? 0;
  }
  a += trait(s, 'restless')?.attack ?? 0;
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
    text: c.inert ? 'Leaves no mark.' : locked ? (s.hero ? 'Used up this turn.' : 'No bonus this turn.') : (k === '01' && !c.damage && !c.blockDamage ? 'No hit to double.' : k === '02' && s.frozen ? 'It is frozen already.' : weak ? (k === '02' && s.thawed ? REACTIONS['24']!.weak : REACTIONS[k]!.weak) : k === '02' && s.thawed ? 'Halve the attack.' : k === '14' ? burnText(s) : REACTIONS[k]?.text) ?? (k ? `Add ${has(s, 'saints-knuckle') ? 10 : 5} damage.` : `Leaves ${ELEMENTS[m]} on the enemy.`),
    damage: d, hurt: Math.max(0, d - z), block: b,
    draw: Math.min(HAND_MAX + 1 - s.hand.length, x),
    cost: c.cost, actions: c.gain + third + (mixed && has(s, 'storm-glass') && (s.totalReactions + 1) % 3 === 0 ? 1 : 0),
    atk: a, armour: Math.max(0, z - d),
    // Wildfire refreshes burn to two turns; cards that burn stack on top.
    burn: Math.max(s.burn, burn) + c.burn + add('burn'), magma: s.magma + magma, freeze,
    heal: Math.min(c.heal, s.maxHp - s.hp), selfHurt: c.selfHurt, meter: c.meter + add('meter') + (mixed && rule(s, 'momentum') ? 1 : 0), spends: !!c.spend, thorns: d > 0 ? trait(s, 'thorns')?.damage ?? 0 : 0,
    mark: c.inert ? s.mark : mixed && trait(s, 'fizzle') ? null : c.linger && s.mark !== null ? s.mark : m,
    power: c.power, inert: c.inert, wash: '', side: null,
  };
}
/** The element a shifting enemy resists on a given turn. */
export const shifted = (f: Pick<Foe, 'enemy'>, turn: number): Element | null => { const t = trait(f, 'shift'); return t ? t.cycle[(turn - 1) % t.cycle.length]! : null; };

export function resolve(s: Combat, inst: CardInst): Outcome {
  const out = land(s, inst);
  if (s.brand === null || out.inert || out.block <= 0) return out;
  out.wash = out.element === s.brand ? 'plain' : 'mixed';
  if (out.wash === 'mixed') {
    const before = [out.k, out.side?.k ?? ''].filter(k => k && k !== 'same').length;
    if (rule(s, 'momentum')) out.meter++;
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
    if (mixed(side.k) && has(s, 'storm-glass') && (s.totalReactions + (mixed(out.k) ? 2 : 1)) % 3 === 0) out.actions++;
  }
  else {
    // Even an enemy you don't aim at hears the bell, counts your cards, and may share a mark.
    const heard = !out.inert && o.toll === out.element ? trait(o, 'toll')!.attack : 0, bond = !out.inert && (trait(s, 'bond') || trait(o, 'bond'));
    out.side = {
      hit: false, k: '', name: '', weak: false, damage: 0, hurt: 0, atk: o.atk + heard + (trait(o, 'restless')?.attack ?? 0), armour: o.armour,
      burn: o.burn, magma: o.magma, freeze: false, thorns: 0, mark: bond ? out.mark : o.mark,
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
  const all = [{ f: s as Foe, r: r as Side | undefined }, ...(s.other ? [{ f: s.other, r: r?.side ?? undefined }] : [])].map(({ f, r }) => {
    const burn = r ? r.burn : f.burn, magma = r ? r.magma : f.magma, dot = (burn ? burnDamage(s) : 0) + magma;
    return { f, atk: r ? r.atk : f.atk, still: f.frozen || !!r?.freeze, dies: f.foe <= (r?.hurt ?? 0) + dot && !(trait(f, 'rebirth') && !f.reborn) };
  });
  const active = all.filter(x => !x.still && !x.dies);
  const branded = s.brand !== null && !r?.wash;
  const raw = active.reduce((n, x) => n + blow(s, x.atk, branded) + (x.atk && all.some(y => y !== x && y.dies) ? trait(x.f, 'mourn')?.attack ?? 0 : 0), 0);
  // Block after thorns have bitten into it, plus what Rime Plate adds at turn end.
  const rime = 5 * (count(s, 'rime') + (r && r.power === 'rime' ? 1 : 0));
  const block = Math.max(0, s.shield + (r?.block ?? 0) - (r?.thorns ?? 0) - (r?.side?.thorns ?? 0)) + rime;
  const through = active.reduce((n, x) => n + pierce(x.f, blow(s, x.atk, branded)), 0);
  return { raw, block, lost: through + Math.max(0, raw - through - block), attacks: active.length > 0 };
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

export const affordable = (s: Combat, c: CardInst) => stats(c).cost <= s.left;
export const canPlay = (s: Combat, uid: number) => !s.over && s.hand.some(c => c.uid === uid && affordable(s, c));

/** Counts a mixed reaction. Only one at full strength breaks a link. */
function react(s: Combat, link: boolean) {
  const links = finisher(s)?.links ?? 0;
  s.reactions++; s.totalReactions++;
  if (link) s.chain = Math.min(links, s.chain + 1);
}
/** The mixed reactions a card causes at full strength. The same one on two enemies counts once. */
const whole = (s: Combat, r: Outcome) => new Set([r.k, r.side?.hit ? r.side.k : ''].filter(k => k && k !== 'same' && strength(s, k) === 1));
/** How many links of the hero's chain a card would break. */
export function breaks(s: Combat, r: Outcome): number {
  return Math.min((finisher(s)?.links ?? 0) - s.chain, whole(s, r).size + (r.wash === 'mixed' ? 1 : 0)) || 0;
}
export const finisher = (s: Combat) => (s.hero ? HEROES[s.hero]!.finisher : undefined);
export const finisherReady = (s: Combat) => { const f = finisher(s); return !!f && !s.over && s.chain >= f.links; };
export const finisherDamage = (s: Combat) => { const f = finisher(s); return f ? f.damage + f.perMeter * s.meter : 0; };
/** The hero's finisher. Costs nothing, hits every enemy past its rules and armour, and brings every reaction back to full strength. */
export function unleash(prev: Combat): Step[] {
  if (!finisherReady(prev)) return [];
  const s = clone(prev), amount = finisherDamage(s), hits = foes(s).map(f => ({ slot: f.slot, amount: Math.min(f.foe, amount) }));
  for (const f of foes(s)) f.foe = Math.max(0, f.foe - amount);
  s.chain = 0; s.fresh = [];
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
  s.meter = (r.spends ? 0 : s.meter) + r.meter;
  for (const [f, x] of [[s, r], [s.other, r.side]] as [Foe | null, Side | null][]) if (f && x) {
    f.armour = x.armour; f.atk = x.atk; f.foe = Math.max(0, f.foe - x.hurt); f.mark = x.mark; f.burn = x.burn; f.magma = x.magma;
    if (x.freeze) { f.frozen = true; if (s.hero) f.thawed = true; }
    if (x.k === 'same') f.might += trait(f, 'grudge')?.attack ?? 0;
  }
  if (!stats(card).inert) s.played.push(r.element);
  s.hp = Math.min(s.maxHp, Math.max(1, s.hp - r.selfHurt) + r.heal);
  drawCards(s, r.draw);
  if (r.k === 'same') s.resonances++;
  // Hitting two marks at once can cause two reactions, even the same one twice.
  const set = [r.k, r.side?.k ?? ''].filter(k => k && k !== 'same');
  const full = whole(s, r);
  for (const k of set) { react(s, full.delete(k)); s.made[k] = (s.made[k] ?? 0) + 1; }
  for (const k of new Set(set)) { if (!s.hero) s.locks[k] = s.turn + 1; s.fresh.push(k); }
  if (r.wash) { s.brand = null; if (r.wash === 'mixed') react(s, true); }
  const events = settle(s), bite = r.thorns + (r.side?.thorns ?? 0);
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
export const special = (s: Combat, f: Foe = s): Special => { const { intents } = ENEMIES[f.enemy]!; return intents[(s.turn - 1) % intents.length]![2] ?? {}; };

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
    const raw = blow(s, f().atk, branded), stopped = Math.min(s.shield, raw - pierce(f(), raw)), loss = raw - stopped, saved = wound(s, loss);
    s.shield -= stopped;
    f().armour = (trait(f(), 'plate') ? f().armour : 0) + f().guard;
    push({ t: 'attack', slot, raw, loss });
    if (s.over) { push({ t: 'loss' }); return steps; }
    if (saved) push({ t: 'saved' });
    const brand = trait(f(), 'brand');
    if (loss && brand) left = { slot, mark: brand.element };
    if (loss && trait(f(), 'leech')) { f().foe = Math.min(f().foeMax, f().foe + loss); push({ t: 'leech', slot, amount: loss }); }
    const what = special(s, f());
    if (Object.keys(what).length) {
      for (let i = 0; i < (what.grit ?? 0); i++) s.used.push({ uid: -1 - s.gritted++, id: 'grit', up: false });
      f().might += what.grow ?? 0;
      f().foe = Math.min(f().foeMax, f().foe + (what.heal ?? 0));
      s.sapped += what.sap ?? 0;
      push({ t: 'special', slot, what });
    }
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
  for (const slot of changing) { const f = at(s, slot)!; f.enemy = trait(f, 'second')!.becomes; push({ t: 'second', slot }); }
  for (const slot of slots()) { const f = at(s, slot)!; if (!f.enraged && trait(f, 'enrage') && f.foe <= f.foeMax / 2) { f.enraged = true; push({ t: 'enrage', slot }); } }
  const saved = s.hand.filter(c => c.uid === s.kept);
  s.used.push(...s.hand.filter(c => c.uid !== s.kept));
  s.hand = saved; s.kept = null;
  drawCards(s, s.handSize - s.hand.length);
  s.turn++;
  planTurn(s);
  steps.push({ e: { t: 'turn' }, s });
  return steps;
}
