import { CARDS, CARD_LIST, stats } from '../content/cards.ts';
import { EASIER, ENEMIES, FIGHTS, fightsFor } from '../content/enemies.ts';
import { EVENTS, EVENT_IDS } from '../content/events.ts';
import { FIRST_HERO, HEROES } from '../content/heroes.ts';
import { fromOneBar, NOTHING, SHARED, type Open } from '../content/unlocks.ts';
import { metByWinning, metInFight } from './goals.ts';
import { RELICS, RELIC_LIST } from '../content/relics.ts';
import { TIDES } from '../content/tides.ts';
import { foes, LATER, startCombat, startDuel, type Combat, type Step } from './combat.ts';
import { BUILDS, type Build } from '../content/builds.ts';
import { ALL } from '../content/elements.ts';
import { CHESTS, makeMap, nodeAt, ROWS, type MapNode } from './map.ts';
import { int, pick, rand, sample, shuffle } from './rng.ts';
import type { CardDef, CardInst, Element, EventChoice, PickMode, Rng } from './types.ts';

/** Every card choice in the game offers this many. */
export const CHOICES = 4;
/** Cards from this many past choices stay out of the next one. */
const OFFERS_KEPT = 2;
export const LAST_ACT = 2;
export const STOPS = ROWS + 1;
/** What a chest holds besides a relic, and what it holds once there are no relics left to find. */
const CHEST_GOLD = 25, BARE_CHEST = 75;

export type Screen =
  | { k: 'map' }
  | { k: 'combat'; combat: Combat }
  /** `fresh` lists elements that appear for the first time in this run. */
  | { k: 'reward'; cards: CardInst[]; relics: string[]; healed: number; gold: number; fresh: Element[]; boss: boolean }
  | { k: 'shop'; cards: { card: CardInst; price: number }[]; relics: { id: string; price: number }[]; removed: boolean }
  | { k: 'rest' }
  | { k: 'event'; id: string; done: number | null; gained: string | null }
  /** Choosing a card from the deck. `back` is where canceling leads, if it is allowed. */
  | { k: 'pick'; mode: PickMode; price?: number; then: Screen; back: Screen | null }
  /** `by` is the fight that ended a lost run. */
  | { k: 'end'; won: boolean; by?: string };

export interface Run {
  v: 6;
  seed: string;
  /** Key into HEROES, and what pearls had opened when the run began. */
  hero: string; open: Open;
  mode: 'run' | 'duel';
  hp: number; maxHp: number;
  deck: CardInst[];
  nextUid: number;
  relics: string[];
  gold: number;
  act: number;
  /** One boss per act, known from the start of the run. */
  bosses: string[];
  /** Enemies still to come before any repeats. The first ones wait at the next stops: see `waiting`. */
  bag: { fight: string[]; elite: string[] };
  /** The order elements turn up in, and how many the player has been shown. */
  elements: Element[]; shown: number;
  /** Lighthouse levels, copied in when the run began. */
  perks: Record<string, number>;
  rerolls: number; lifelines: number; removals: number;
  map: MapNode[][];
  /** Nodes visited in this act, oldest first. */
  path: { row: number; col: number }[];
  screen: Screen;
  rng: { fight: Rng; reward: Rng; event: Rng; map: Rng };
  seenEvents: string[];
  /** The cards of the last few choices, newest first: they stay away from the next one. */
  offered: string[][];
  /** `hurt` is the health lost in the fight at hand. */
  tally: { fights: number; elites: number; bosses: number; turns: number; reactions: number; damage: number; best: number; hurt: number };
  /** Goals met so far: ids from content/goals.ts. */
  feats: string[];
}

export const restHeal = (run: Run) => run.relics.includes('hollow-idol') ? 0
  : Math.min(run.maxHp - run.hp, Math.floor(run.maxHp * (0.3 + 0.05 * (run.perks.hearth ?? 0))) + (run.relics.includes('old-compass') ? 12 : 0));
export const where = (run: Run) => { const p = run.path.at(-1); return p ? nodeAt(run.map, p.row, p.col)! : null; };

/** The cards and relics one level opens: a level of the hero's own bar, or of the shared one. */
export const opens = (hero: string, own: boolean, level: number): { cards: string[]; relics: string[] } => own ? { cards: HEROES[hero]!.unlocks[level]!, relics: [] } : { cards: [], relics: [], ...SHARED[level] };
/** What pearls have yet to open. */
export const closed = (open: Open, hero: string) => [...HEROES[hero]!.unlocks.slice(open.own).flat(), ...SHARED.slice(open.shared).flatMap(l => [...(l.cards ?? []), ...(l.relics ?? [])])];
const relicPool = (open: Open, boss = false) => { const shut = closed(open, FIRST_HERO); return RELIC_LIST.filter(r => !!r.boss === boss && !shut.includes(r.id)).map(r => r.id); };
const freeRelics = (run: Run, boss = false) => relicPool(run.open, boss).filter(id => !run.relics.includes(id));
/** An independent stream of randomness for each part of a run. */
const stream = (hashed: number, salt: number): Rng => { const r = { s: (hashed ^ salt) | 0 }; rand(r); return r; };
/** The relics a run can begin with. They follow from the seed and the unlocks, never from the hero, so a good one can decide who goes. */
export const keepsakes = (hashed: number, perks: Record<string, number> = {}, open = NOTHING) => sample(stream(hashed, 0x2b7d), relicPool(open), 3 + (perks.casket ?? 0));
/** Runs begin with the hero's own elements. One more joins after the third stop, then one per act. */
export const openElements = (run: Run): Element[] => run.elements.slice(0, HEROES[run.hero]!.elements.length + run.act + (run.act || run.path.length > 2 ? 1 : 0));
const cardPool = (run: Run, rarity: 'common' | 'rare', elements = openElements(run)) => {
  const shut = closed(run.open, run.hero);
  return CARD_LIST.filter(c => c.rarity === rarity && (!c.hero || c.hero === run.hero) && !HEROES[run.hero]!.deck.includes(c.id) && elements.includes(c.element) && !shut.includes(c.id));
};

/** The builds this run can hold: see content/builds.ts. */
const buildsIn = (run: Run) => Object.values(BUILDS).filter(b => b.element === undefined || openElements(run).includes(b.element));
/** Cards and relics it takes before a run counts as going for a build. */
const BEGUN = 2;
/** The build a run is going for: the one it owns most cards and relics of. Several if they are level, none before it has begun one. */
export function leaning(run: Run): Build[] {
  const own = buildsIn(run).map(b => ({ b, n: run.deck.filter(c => b.cards.includes(c.id)).length + run.relics.filter(x => b.relics.includes(x)).length })), most = Math.max(...own.map(x => x.n));
  return most < BEGUN ? [] : own.filter(x => x.n === most).map(x => x.b);
}

/** The health a hero sets out with, Lighthouse upgrades included. */
export const startHp = (hero: string, perks: Record<string, number>) => HEROES[hero]!.hp + 4 * (perks.hide ?? 0);

/** `open` is what pearls have opened so far, `bottled` a card kept from the run before. */
export function newRun(seed: string, hashed: number, perks: Record<string, number> = {}, hero = FIRST_HERO, open = NOTHING, relic?: string, bottled?: string | null): Run {
  const who = HEROES[hero]!;
  const from = (salt: number) => stream(hashed, salt);
  const reward = from(0x51ab), map = from(0x3c91), fight = from(0x77e3), hp = startHp(hero, perks);
  const run: Run = {
    v: 6, seed, hero, open: { ...open }, mode: 'run', hp, maxHp: hp, deck: [], nextUid: 0, relics: [], gold: 60 + 35 * (perks.purse ?? 0), act: 0,
    bosses: [0, 1, 2].map(act => pick(fight, fightsFor(act, 'boss'))), bag: { fight: [], elite: [] },
    elements: [...who.elements, ...shuffle(reward, ALL.filter(e => !who.elements.includes(e)))], shown: who.elements.length,
    perks: { ...perks }, rerolls: perks.eye ?? 0, lifelines: perks.breath ?? 0, removals: 0,
    map: makeMap(map, !!TIDES[0]), path: [], screen: { k: 'map' },
    rng: { fight, reward, event: from(0x19d5), map }, seenEvents: [], offered: [],
    tally: { fights: 0, elites: 0, bosses: 0, turns: 0, reactions: 0, damage: 0, best: 0, hurt: 0 }, feats: [],
  };
  who.deck.forEach(id => addCard(run, id));
  sample(reward, run.deck, perks.hands ?? 0).forEach(c => (c.up = true));
  if (bottled && CARDS[bottled]) addCard(run, bottled);
  if (relic && keepsakes(hashed, perks, open).includes(relic)) gainRelic(run, relic);
  restock(run);
  return run;
}
export function newDuel(seed: number): Run {
  const run = newRun('duel', seed);
  run.mode = 'duel';
  run.screen = { k: 'combat', combat: startDuel(seed) };
  return run;
}

const make = (run: Run, id: string): CardInst => ({ uid: run.nextUid++, id, up: false });
const addCard = (run: Run, id: string) => run.deck.push(make(run, id));
function gainRelic(r: Run, id: string) {
  r.relics.push(id);
  if (id === 'cork-charm') r.lifelines++;
  if (id === 'black-pearl') { r.maxHp += 25; r.hp = r.maxHp; }
}
const edit = (run: Run, fn: (r: Run) => void): Run => { const r = structuredClone(run); fn(r); return r; };

export function reachable(run: Run): MapNode[] {
  const here = where(run);
  return here ? here.next.map(c => nodeAt(run.map, here.row + 1, c)!) : run.map[0]!;
}

/** Nobody has more than a starting deck in the very first fight: it is always a single enemy, and one that leaves nothing on you. */
const gentle = (id: string) => FIGHTS[id]!.enemies.length === 1 && !ENEMIES[id]!.traits.some(t => t.t === 'brand');
/** Who may come for fight number `n` of the first act, counted from 0. */
const suits = (n: number) => (id: string) => (n ? n > 2 || EASIER.includes(id) : gentle(id));
/** Who waits at each stop you could choose next. A fight from an older save may have nobody yet. */
export function waiting(run: Run): { node: MapNode; fight: string }[] {
  // Counted on the map, not from fights won, so that the Spyglass sees the same enemies you will meet.
  const bag = { fight: [...run.bag.fight], elite: [...run.bag.elite] }, fought = run.act ? 3 : run.path.filter(p => nodeAt(run.map, p.row, p.col)?.type === 'fight').length;
  return reachable(run).flatMap(node => {
    if (node.type === 'boss') return [{ node, fight: run.bosses[run.act]! }];
    if (node.type !== 'fight' && node.type !== 'elite') return [];
    const from = bag[node.type], i = node.type === 'fight' ? Math.max(0, from.findIndex(suits(fought))) : 0;
    return from[i] ? [{ node, fight: from.splice(i, 1)[0]! }] : [];
  });
}
/** Who waits after a stop you could choose next, for the Spyglass. An event may change that, so nobody can see past one. */
export function beyond(run: Run, node: MapNode): { node: MapNode; fight: string }[] {
  // Traveling works on a copy, so the stops are looked up again in this run's own map.
  return node.type === 'event' || node.type === 'boss' ? [] : waiting({ ...travel(run, node.row, node.col), screen: { k: 'map' } }).map(w => ({ ...w, node: run.map[w.node.row]!.find(n => n.col === w.node.col)! }));
}
/** Keeps enough enemies in each bag for every stop a fork can lead to. */
function restock(r: Run, not?: string) {
  for (const kind of ['fight', 'elite'] as const) if (r.bag[kind].length < 3) {
    const more = fightsFor(r.act, kind === 'elite' ? 'elite' : 'normal').filter(id => !r.bag[kind].includes(id) && id !== not);
    r.bag[kind].push(...shuffle(r.rng.fight, more));
  }
}

export const travel = (run: Run, row: number, col: number) => edit(run, r => {
  const node = reachable(r).find(n => n.row === row && n.col === col), seen = waiting(r).filter(x => x.node.type !== 'boss');
  if (r.screen.k !== 'map' || !node) return;
  // Enemies you walk past go to the back, so the next fork shows new ones.
  const met = seen.find(x => x.node === node)?.fight;
  for (const { node: { type }, fight } of seen) { const bag = r.bag[type as 'fight' | 'elite']; bag.splice(bag.indexOf(fight), 1); if (fight !== met) bag.push(fight); }
  r.path.push({ row, col });
  if (node.type === 'rest') { r.screen = { k: 'rest' }; return; }
  if (node.type === 'event') {
    const here = EVENT_IDS.filter(id => (EVENTS[id]!.act ?? r.act) === r.act && (EVENTS[id]!.hero ?? r.hero) === r.hero), fresh = here.filter(id => !r.seenEvents.includes(id)), all = fresh.length ? fresh : here;
    // About half of them belong to the act, when it still has any left.
    const own = all.filter(id => EVENTS[id]!.act === r.act), from = [own, all.filter(id => !own.includes(id))].filter(x => x.length), id = pick(r.rng.event, from[int(r.rng.event, from.length)]!);
    r.seenEvents.push(id);
    r.screen = { k: 'event', id, done: null, gained: null };
    return;
  }
  if (node.type === 'shop') { r.screen = stock(r); return; }
  if (node.type === 'chest') {
    const relics = treasure(r), gold = relics.length ? CHEST_GOLD : BARE_CHEST;
    r.gold += gold;
    r.screen = relics.length ? { k: 'reward', healed: 0, gold, boss: false, fresh: [], cards: [], relics } : { k: 'map' };
    return;
  }
  battle(r, node.type, node.type === 'fight' ? row : 0, false, met);
});

/** The share of its health the first enemy of a run has. */
export const FIRST_FIGHT = 0.75;
/** Extra health for act 1's elites and bosses. Raise or lower it here to make act 1 harder or easier: its normal fights stay as they are. */
export const ACT_1_EDGE = 1.05;
/** What every attack gains in act 1's normal fights after the chest, shared between two enemies. By then a deck has grown, and without this the second half is easier than the first. */
export const LATE_EDGE = 6;
/** Extra enemy health per act, for all a deck can do by then. Measured with bots, so that whole runs are won as often as when acts were shorter. */
const DEEPER = [1, 1.25, 1.5];

/** Fights grow tougher deeper into an act. `guarded` ones hold a relic, and are tougher still. */
function battle(r: Run, type: 'fight' | 'elite' | 'boss', deep: number, guarded = false, met?: string) {
  // A fight just before the boss is as tough as it was when acts were half as long. An older run may still be on such a map.
  const far = deep * 6 / (r.map.length - 3), opening = !r.act && r.path.length < 2, tide = where(r)?.tide ? TIDES[r.act] : null;
  if (type !== 'boss' && !met) restock(r);
  const enemy = type === 'boss' ? r.bosses[r.act]! : met ?? r.bag[type].shift()!;
  restock(r, enemy);
  r.tally.hurt = 0;
  r.screen = { k: 'combat', combat: startCombat({
    enemy, hero: r.hero, hp: r.hp, maxHp: r.maxHp, deck: r.deck, relics: r.relics, lifelines: r.lifelines, seed: Math.floor(rand(r.rng.fight) * 2 ** 32) | 0,
    tide: tide && { name: tide.name, art: tide.art, mark: tide.mark, every: tide.every },
    scale: opening ? FIRST_FIGHT : DEEPER[r.act]! * (!r.act && type !== 'fight' ? ACT_1_EDGE : 1) * (1 + far * 0.04 + (guarded ? 0.25 : 0)), might: Math.floor(far / 3) + (guarded ? 3 : 0) + (!r.act && type === 'fight' && deep > CHESTS ? Math.round(LATE_EDGE / FIGHTS[enemy]!.enemies.length) : 0),
  }) };
}

/** The enemies an event's fight would hold, with their health, so nobody has to choose blindly. */
export function lurking(run: Run, kind: 'normal' | 'elite') {
  const s = edit(run, r => promised(r, kind)).screen;
  return s.k === 'combat' ? foes(s.combat).map(f => ({ name: ENEMIES[f.enemy]!.name, hp: f.foeMax })) : [];
}
const promised = (r: Run, kind: 'normal' | 'elite') => battle(r, kind === 'elite' ? 'elite' : 'fight', kind === 'elite' ? 0 : where(r)!.row, kind === 'normal');

/** Stores the fight after an action. Cheap enough to save every time. */
export function setCombat(run: Run, combat: Combat, steps: Step[] = []): Run {
  const tally = { ...run.tally }, before = run.screen.k === 'combat' ? run.screen.combat : combat;
  let hp = before.hp;
  for (const { e, s } of steps) {
    tally.hurt += Math.max(0, hp - s.hp); hp = s.hp;
    if (e.t === 'play') { const hurt = e.out.hurt + (e.out.side?.hurt ?? 0); tally.damage += hurt; tally.best = Math.max(tally.best, hurt); tally.reactions += [e.out.k, e.out.side?.k].filter(k => k && k !== 'same').length + (e.out.wash === 'mixed' ? 1 : 0); }
    if (e.t === 'finisher') { const hurt = e.hits.reduce((n, h) => n + h.amount, 0); tally.damage += hurt; tally.best = Math.max(tally.best, hurt); }
    if (e.t === 'dot' || e.t === 'answer') tally.damage += e.amount;
    if (e.t === 'turn' || e.t === 'win') tally.turns++;
  }
  // The turn you die on counts too.
  if (combat.over && combat.over !== 'win' && !before.over) tally.turns++;
  return { ...run, hp: combat.hp, maxHp: combat.maxHp, lifelines: combat.lifelines, tally, feats: [...new Set([...run.feats, ...metInFight(before, steps, tally.hurt)])], screen: { k: 'combat', combat } };
}

/** Always CHOICES different cards. `must` guarantees one card of a newly met element, at least one card is the hero's own, and a choice without a card for the run's build is followed by one that has it. */
function offer(r: Run, rareChance: number, upChance: number, must: Element[] = []): CardInst[] {
  const cards: CardInst[] = [], lean = leaning(r), fits = (id: string) => lean.some(b => b.cards.includes(id)), last = r.offered[0], owed = !!last && lean.length > 0 && !last.some(fits);
  while (cards.length < CHOICES) {
    const want = must[cards.length], rarity = rand(r.rng.reward) < rareChance ? 'rare' : 'common';
    // Nothing from the last few choices, unless that leaves too little to choose from.
    const free = (from: CardDef[]) => { const all = from.filter(c => !cards.some(x => x.id === c.id)), unseen = all.filter(c => !r.offered.flat().includes(c.id)); return unseen.length < CHOICES ? all : unseen; };
    let pool = free(cardPool(r, rarity, want === undefined ? undefined : [want]));
    // The card owed to the build, of this rarity if there is one. A recent card may come back before none does.
    if (owed && cards.length === must.length && !cards.some(x => fits(x.id))) { const common = cardPool(r, 'common'); pool = [pool, free(common), common].map(p => p.filter(c => fits(c.id))).find(p => p.length) ?? pool; }
    // The last card must be the hero's if none before it was: of this rarity if there is one, otherwise a common.
    if (cards.length === CHOICES - 1 && !cards.some(x => CARDS[x.id]!.hero)) pool = [pool, free(cardPool(r, 'common'))].map(p => p.filter(c => c.hero)).find(p => p.length) ?? pool;
    // Too few rares of these elements left: fall back to commons.
    const from = pool.length ? pool : free(cardPool(r, 'common'));
    cards.push({ ...make(r, pick(r.rng.reward, from).id), up: rand(r.rng.reward) < upChance });
  }
  r.offered = [cards.map(c => c.id), ...r.offered].slice(0, OFFERS_KEPT);
  return shuffle(r.rng.reward, cards);
}
/** A chest's two relics: one for the build the run is going for, and one that could start another. Any relic fills a gap. */
function treasure(r: Run): string[] {
  const free = freeRelics(r), left = (b: Build) => b.relics.filter(x => free.includes(x)), all = buildsIn(r).filter(b => left(b).length), lean = leaning(r), mine = all.filter(b => lean.includes(b)), found: string[] = [];
  for (let from = mine.length ? mine : all; from.length && found.length < 2; ) { const b = pick(r.rng.reward, from); found.push(pick(r.rng.reward, left(b))); from = all.filter(x => x !== b); }
  return shuffle(r.rng.reward, [...found, ...sample(r.rng.reward, free.filter(x => !found.includes(x)), 2 - found.length)]);
}
const rareChance = (type: string | undefined, act: number) => type === 'boss' ? 1 : type === 'elite' ? 0.4 : 0.1 + 0.05 * act;

/** Call once the last blow has been shown. */
export const finishCombat = (run: Run) => edit(run, r => {
  if (r.screen.k !== 'combat' || !r.screen.combat.over) return;
  const won = r.screen.combat.over === 'win', stop = where(r)?.type, boss = stop === 'boss';
  // A fight that began in an event always guards something, and may be an elite's.
  const type = stop === 'event' && FIGHTS[r.screen.combat.fight]!.kind === 'elite' ? 'elite' : stop;
  if (won) { r.tally.fights++; if (type === 'elite') r.tally.elites++; if (boss) r.tally.bosses++; r.feats = [...new Set([...r.feats, ...metByWinning(r, type)])]; }
  if (!won || r.mode === 'duel' || (boss && r.act === LAST_ACT)) { r.screen = won ? { k: 'end', won } : { k: 'end', won, by: r.screen.combat.fight }; return; }
  const healed = r.relics.includes('drowned-rosary') ? Math.min(4, r.maxHp - r.hp) : 0;
  r.hp += healed;
  const roll = int(r.rng.reward, 11);
  const gold = r.relics.includes('drowned-crown') ? 0 : (boss ? 90 : type === 'elite' ? 28 : 12) + roll + (r.relics.includes('salt-purse') ? 10 : 0) + (where(r)?.tide ? TIDES[r.act]?.gold ?? 0 : 0);
  r.gold += gold;
  const cards = choice(r, rareChance(type, r.act));
  r.screen = { k: 'reward', healed, gold, boss, ...cards, relics: boss ? sample(r.rng.reward, freeRelics(r, true), 3) : type === 'elite' || type === 'event' ? sample(r.rng.reward, freeRelics(r), type === 'elite' ? 2 + (r.perks.spade ?? 0) : 2) : [] };
});
/** A card choice, which also introduces any element that has just joined the run. */
function choice(r: Run, rare: number) {
  const open = openElements(r), fresh = open.slice(r.shown);
  r.shown = Math.max(r.shown, open.length);
  return { fresh, cards: offer(r, rare, 0.12 * r.act, fresh) };
}
/** Swaps the offered cards for new ones, if the Lighthouse has granted any. */
export const reroll = (run: Run) => edit(run, r => {
  if (r.screen.k !== 'reward' || !r.rerolls) return;
  r.rerolls--;
  r.screen.cards = offer(r, rareChance(where(r)?.type, r.act), 0.12 * r.act);
});

/** Everything the merchant sells. One card is half price. */
function stock(r: Run): Screen {
  const off = r.relics.includes('lead-coin') ? 0.75 : 1, sale = int(r.rng.reward, CHOICES);
  const price = (base: number, extra = 1) => Math.round((base + int(r.rng.reward, 13)) * off * extra);
  return {
    k: 'shop', removed: false,
    cards: offer(r, 0.3, 0.12 * r.act).map((card, i) => ({ card, price: price(CARDS[card.id]!.rarity === 'rare' ? 105 : 48, i === sale ? 0.5 : 1) })),
    relics: sample(r.rng.reward, freeRelics(r), 3).map(id => ({ id, price: price(115) })),
  };
}
/** The Torn Page pays for the first one. */
export const removePrice = (run: Run) => run.perks.page && !run.removals ? 0 : Math.round((60 + 25 * run.removals) * (run.relics.includes('lead-coin') ? 0.75 : 1));
export const canRemove = (run: Run) => run.screen.k === 'shop' && !run.screen.removed && run.deck.length > MIN_DECK;
export const buyCard = (run: Run, uid: number) => edit(run, r => {
  if (r.screen.k !== 'shop') return;
  const i = r.screen.cards.findIndex(c => c.card.uid === uid), item = r.screen.cards[i];
  if (!item || item.price > r.gold) return;
  r.gold -= item.price; r.deck.push(item.card); r.screen.cards.splice(i, 1);
});
export const buyRelic = (run: Run, id: string) => edit(run, r => {
  if (r.screen.k !== 'shop') return;
  const i = r.screen.relics.findIndex(x => x.id === id), item = r.screen.relics[i];
  if (!item || item.price > r.gold) return;
  r.gold -= item.price; r.screen.relics.splice(i, 1); gainRelic(r, id);
});
/** Paid for when a card is chosen, so backing out costs nothing. */
export const buyRemoval = (run: Run) => edit(run, r => {
  if (r.screen.k !== 'shop' || !canRemove(r) || removePrice(r) > r.gold) return;
  r.screen = { k: 'pick', mode: 'remove', price: removePrice(r), then: { ...r.screen, removed: true }, back: r.screen };
});
export const leaveShop = (run: Run) => edit(run, r => { if (r.screen.k === 'shop') r.screen = { k: 'map' }; });

export const takeRelic = (run: Run, id: string) => edit(run, r => {
  if (r.screen.k !== 'reward' || !r.screen.relics.includes(id)) return;
  gainRelic(r, id); r.screen.relics = [];
  // A chest holds no cards.
  if (!r.screen.cards.length) r.screen = { k: 'map' };
});
/** Pass null to skip the card. */
/** Gold for taking no card, with the Beggar's Bowl. */
export const alms = (run: Run) => 15 * (run.perks.bowl ?? 0);
export const takeCard = (run: Run, uid: number | null) => edit(run, r => {
  if (r.screen.k !== 'reward') return;
  const card = r.screen.cards.find(c => c.uid === uid);
  if (uid !== null && !card) return;
  if (card) r.deck.push(card); else r.gold += alms(r);
  if (r.screen.boss) {
    r.act++; r.path = []; r.map = makeMap(r.rng.map, !!TIDES[r.act]); r.bag = { fight: [], elite: [] }; restock(r);
    r.hp = Math.min(r.maxHp, r.hp + Math.ceil((r.maxHp - r.hp) * ACT_HEAL));
  }
  r.screen = { k: 'map' };
});

/** Share of missing HP restored between acts. */
export const ACT_HEAL = 0.75;
/** Decks can't be thinned below this. */
const MIN_DECK = 6;

const useful = (c: CardInst) => CARDS[c.id]!.rarity !== 'junk';
export const pickable = (run: Run, mode: PickMode) => run.deck.filter(c => mode === 'upgrade' ? !c.up && useful(c) : mode !== 'copy' || useful(c));

/** What the sea asks for the time to rest and practice at the same stop. */
export const STAY = 75;
export const rest = (run: Run, how: 'heal' | 'upgrade' | 'both') => edit(run, r => {
  if (r.screen.k !== 'rest') return;
  if (how === 'both') {
    if (r.gold < STAY || !pickable(r, 'upgrade').length) return;
    r.gold -= STAY; r.hp += restHeal(r);
    r.screen = { k: 'pick', mode: 'upgrade', then: { k: 'map' }, back: null };
    return;
  }
  if (how === 'heal') { r.hp += restHeal(r); r.screen = { k: 'map' }; }
  else if (pickable(r, 'upgrade').length) r.screen = { k: 'pick', mode: 'upgrade', then: { k: 'map' }, back: { k: 'rest' } };
});

/** Why a choice can't be taken, or null if it can. */
export function blocked(run: Run, c: EventChoice): string | null {
  if (c.hp && c.hp < 0 && run.hp <= -c.hp) return 'Not enough HP';
  if (c.maxHp && c.maxHp < 0 && run.maxHp <= 20) return 'Not enough max HP';
  if (c.gold && run.gold < -c.gold) return `Not enough gold (you have ${run.gold})`;
  if (c.relic && !freeRelics(run).length) return 'You have every relic';
  if (c.pick && pickable(run, c.pick).length < (c.times ?? 1)) return 'Not enough cards to choose from';
  if (c.pick === 'remove' && run.deck.length < MIN_DECK + (c.times ?? 1)) return 'Your deck is too small';
  return null;
}

export const chooseEvent = (run: Run, index: number) => edit(run, r => {
  if (r.screen.k !== 'event' || r.screen.done !== null) return;
  const { id } = r.screen, c = EVENTS[id]!.choices[index];
  if (!c || blocked(r, c)) return;
  if (c.maxHp) { r.maxHp += c.maxHp; if (c.maxHp > 0) r.hp += c.maxHp; }
  r.hp = Math.min(r.maxHp, r.hp + (c.hp ?? 0));
  let gained: string | null = null;
  r.gold += c.gold ?? 0;
  if (c.relic) gainRelic(r, (gained = pick(r.rng.event, freeRelics(r))));
  if (c.rare) addCard(r, (gained = pick(r.rng.event, cardPool(r, 'rare')).id));
  for (let i = 0; i < (c.grit ?? 0); i++) addCard(r, 'grit');
  r.screen = { k: 'event', id, done: index, gained };
  if (c.pick) for (let i = 0; i < (c.times ?? 1); i++) r.screen = { k: 'pick', mode: c.pick, then: r.screen, back: null };
});
/** Back to the map, or on to the fight or card choice the event promised. */
export const leaveEvent = (run: Run) => edit(run, r => {
  if (r.screen.k !== 'event' || r.screen.done === null) return;
  const c = EVENTS[r.screen.id]!.choices[r.screen.done]!;
  if (c.fight) promised(r, c.fight);
  else r.screen = c.cards ? { k: 'reward', healed: 0, gold: 0, boss: false, relics: [], ...choice(r, c.cards === 'rare' ? 1 : rareChance('fight', r.act)) } : { k: 'map' };
});

export const pickCard = (run: Run, uid: number) => edit(run, r => {
  if (r.screen.k !== 'pick') return;
  const { mode, then, price } = r.screen, i = r.deck.findIndex(c => c.uid === uid), card = r.deck[i];
  if (!card || !pickable(r, mode).includes(card)) return;
  if (mode === 'upgrade') card.up = true;
  else if (mode === 'remove') { r.deck.splice(i, 1); if (price !== undefined) { r.gold -= price; r.removals++; } }
  else if (mode === 'copy') r.deck.push({ ...make(r, card.id), up: card.up });
  else {
    const got = pick(r.rng.event, cardPool(r, 'rare').filter(c => c.id !== card.id));
    r.deck[i] = make(r, got.id);
    if (then.k === 'event') then.gained = got.id;
  }
  r.screen = then;
});
export const cancelPick = (run: Run) => edit(run, r => { if (r.screen.k === 'pick' && r.screen.back) r.screen = r.screen.back; });

export const depth = (run: Run) => `${run.path.length} / ${run.map.length}`;
/** A first run with a hero always earns enough for one upgrade. */
export const FIRST_PEARLS = 10;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** Pearls a finished run is worth. */
export function pearls(run: Run, first = false): { label: string; amount: number }[] {
  const won = run.screen.k === 'end' && run.screen.won, { fights, elites, bosses } = run.tally, rows = [
    { label: `${many(fights, 'fight', 'fights')} won`, amount: fights }, { label: `${many(elites, 'elite', 'elites')} beaten`, amount: elites * 3 },
    { label: `${many(bosses, 'boss', 'bosses')} beaten`, amount: bosses * 8 }, { label: 'The Ash Heron', amount: won ? 20 : 0 },
  ].filter(x => x.amount), sum = rows.reduce((n, x) => n + x.amount, 0);
  return first && sum < FIRST_PEARLS ? [...rows, { label: `First run as the ${HEROES[run.hero]!.name}`, amount: FIRST_PEARLS - sum }] : rows;
}

/** Reads a save. Returns null rather than a run that could break later. */
export function parseRun(text: string | null): Run | null {
  try {
    const r = JSON.parse(text!) as Run;
    // Saves from before there were heroes carry on as the Exile. Before the pearl bar there were no goals either.
    if ((r?.v as number) === 3) { Object.assign(r, { v: 4, hero: FIRST_HERO }); if (r.screen?.k === 'combat') Object.assign(r.screen.combat, { hero: FIRST_HERO, meter: 0 }); }
    // Fights saved before marks on you and tides existed, and those that still counted Momentum beside the links.
    if (r?.screen?.k === 'combat') { const { chain, ...c } = r.screen.combat as Combat & { chain?: number }; r.screen.combat = { ...{ brand: null, made: {}, tide: null, primed: 0, soon: { ...LATER }, answer: [], grown: {} }, ...c, meter: chain ?? c.meter }; }
    if (r) r.offered ??= [];
    if ((r?.v as number) === 4) { Object.assign(r, { v: 5, level: 0, feats: [] }); r.tally.hurt = 0; }
    // One bar became two.
    if ((r?.v as number) === 5) { const { level, ...rest } = r as Run & { level?: number }; return parseRun(JSON.stringify({ ...rest, v: 6, open: fromOneBar(level ?? 0) })); }
    // The first relic used to be chosen inside the run. A save from that moment has nothing in it yet.
    if (r?.v !== 6 || !HEROES[r.hero] || !r.screen || (r.screen.k as string) === 'keepsake' || !r.map?.length) return null;
    const cards = [...r.deck, ...(r.screen.k === 'combat' ? [...r.screen.combat.hand, ...r.screen.combat.pile, ...r.screen.combat.used, ...r.screen.combat.gone] : r.screen.k === 'shop' ? r.screen.cards.map(c => c.card) : r.screen.k === 'reward' ? r.screen.cards : [])];
    cards.forEach(stats);
    if (!r.relics.every(id => RELICS[id]) || !cards.every(c => CARDS[c.id])) return null;
    return r;
  } catch { return null; }
}
