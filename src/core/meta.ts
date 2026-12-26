import { CAST, FIRST_HERO, HEROES } from '../content/heroes.ts';
import { GOALS, type Goal } from '../content/goals.ts';
import { UPGRADES } from '../content/lighthouse.ts';
import { fromOneBar, ONE_BAR_COSTS, OWN, SHARED, type Open } from '../content/unlocks.ts';
import { FIGHTS, ENEMIES } from '../content/enemies.ts';
import { CARDS } from '../content/cards.ts';
import { REACTIONS } from '../content/elements.ts';
import { nodeAt } from './map.ts';
import { LAST_ACT, pearls, STOPS, type Run } from './run.ts';

/** What stays with the player between runs. */
export interface Meta { v: 1;
  /** To spend at the Lighthouse. */
  pearls: number;
  /** Every pearl ever earned, and how many of them the player has watched go into a bar. The rest wait for the end of the next run. */
  earned: number; told: number;
  /** Of those in a bar, the ones in each hero's own. All others are in the shared one. */
  own: Record<string, number>;
  /** Goals met, by id. Each pays once. */
  goals: string[];
  /** The card kept for the next run, with the Message in a Bottle. */
  bottle: string | null;
  /** Lighthouse upgrades. */
  levels: Record<string, number>;
  runs: number; wins: number; /** Furthest stop reached, counted across acts of `stops` each. */ best: number; stops: number;
  /** Finished runs per hero that count toward the next hero. */
  played: Record<string, number>;
  /** How many of their memories each hero has had at rest stops, in finished runs. Holds every hero who has finished one, however short. */
  heard: Record<string, number>;
  /** For the collection. How often each enemy was beaten (0: only met), every card held or offered, and how often each reaction was used. */
  seen: { enemies: Record<string, number>; cards: string[]; reactions: Record<string, number> };
}
export const newMeta = (): Meta => ({ v: 1, pearls: 0, earned: 0, told: 0, own: {}, goals: [], bottle: null, levels: {}, runs: 0, wins: 0, best: 0, stops: STOPS, played: {}, heard: {}, seen: { enemies: {}, cards: [], reactions: {} } });

/** What the two bars hold. */
export type Bars = Pick<Meta, 'told' | 'own'>;
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0), SHARED_COSTS = SHARED.map(l => l.cost);
const climb = (costs: number[], pearls: number) => {
  let level = 0;
  for (; level < costs.length && pearls >= costs[level]!; level++) pearls -= costs[level]!;
  return { level, into: pearls, cost: costs[level] ?? null };
};
const both = (m: Bars, hero: string) => ({ own: climb(OWN, m.own[hero] ?? 0), shared: climb(SHARED_COSTS, m.told - sum(Object.values(m.own))) });
/** What a run with this hero can hold. */
export const opened = (m: Bars, hero: string): Open => { const { own, shared } = both(m, hero); return { own: own.level, shared: shared.level }; };
/** The bar this hero's next pearl goes into, the one that asks less for its next level: how many levels are open for them in all, and where this one stands. `cost` is null once everything is open. */
export function bar(m: Bars, hero: string): { level: number; own: boolean; at: number; into: number; cost: number | null } {
  const { own, shared } = both(m, hero), mine = own.cost !== null && own.cost <= (shared.cost ?? Infinity), { level: at, into, cost } = mine ? own : shared;
  return { level: own.level + shared.level, own: mine, at, into, cost };
}
/** Pearls going into the bars, one by one. */
export function pour<T extends Bars>(m: T, hero: string, pearls = 1): T {
  const own = { ...m.own };
  let told = m.told;
  for (; pearls > 0; pearls--) { if (bar({ told, own }, hero).own) own[hero] = (own[hero] ?? 0) + 1; told++; }
  return { ...m, told, own };
}
/** What still keeps a hero locked. A battle won with the one before them is enough, however that run ends. The last one is the reward for winning a whole run, with anyone. */
export function needs(m: Meta, hero: string): 'battle' | 'win' | null {
  const i = CAST.indexOf(hero);
  return i && !m.played[CAST[i - 1]!] ? 'battle' : i && i === CAST.length - 1 && !m.wins ? 'win' : null;
}
/** Whether a hero can be played. 'coming' when nothing keeps them locked but they are not in the game yet. */
export const access = (m: Meta, hero: string): 'open' | 'locked' | 'coming' => (needs(m, hero) ? 'locked' : HEROES[hero] ? 'open' : 'coming');
/** Quitting straight away should not unlock anything. */
const counts = (run: Run) => run.tally.fights > 0 || (run.screen.k === 'end' && run.screen.won);
/** The rest stops of a run so far. Of the acts behind it only an average is known. */
const rests = (run: Run) => run.act * 2 + run.path.filter(p => nodeAt(run.map, p.row, p.col)?.type === 'rest').length;
/** The memory that comes back at the rest stop the run stands at. They go on from run to run. */
export const memory = (m: Meta, run: Run) => { const { memories } = HEROES[run.hero]!; return memories[Math.max(0, (m.heard[run.hero] ?? 0) + rests(run) - 1) % memories.length]!; };
/** The goals a run met for the first time. */
export const newGoals = (m: Meta, run: Run) => GOALS.filter(g => run.feats.includes(g.id) && !m.goals.includes(g.id));
/** What to aim for next. */
export const openGoals = (m: Meta, n = 3) => GOALS.filter(g => !m.goals.includes(g.id)).slice(0, n);
export const goalText = (g: Goal, hero = FIRST_HERO) => (typeof g.text === 'string' ? g.text : g.text(HEROES[hero]!));
/** Everything a finished run pays, row by row. `m` is what the player had before it. */
export const payout = (m: Meta, run: Run): { label: string; amount: number; goal?: true }[] => [...pearls(run, !(run.hero in m.heard)), ...newGoals(m, run).map(g => ({ label: goalText(g, run.hero), amount: g.pearls, goal: true as const }))];

export const nextLevel = (m: Meta, id: string) => UPGRADES.find(u => u.id === id)?.levels[m.levels[id] ?? 0] ?? null;
export function buy(m: Meta, id: string): Meta {
  const next = nextLevel(m, id);
  if (!next || next.cost > m.pearls) return m;
  return { ...m, pearls: m.pearls - next.cost, levels: { ...m.levels, [id]: (m.levels[id] ?? 0) + 1 } };
}
/** Adds a finished run. The caller must do this once per run. `told` is false for a run that ends without its last screen: its pearls can be spent, and go into the bars after the next one. */
export function bank(m: Meta, run: Run, told = true): Meta {
  const won = run.screen.k === 'end' && run.screen.won, got = payout(m, run).reduce((n, x) => n + x.amount, 0), earned = m.earned + got;
  return {
    ...(told ? pour(m, run.hero, earned - m.told) : m), pearls: m.pearls + got, earned, goals: [...m.goals, ...newGoals(m, run).map(g => g.id)], runs: m.runs + 1, wins: m.wins + (won ? 1 : 0),
    best: Math.max(m.best, furthest(run.act, run.path.length, run.map.length)),
    played: counts(run) ? { ...m.played, [run.hero]: (m.played[run.hero] ?? 0) + 1 } : m.played,
    heard: { ...m.heard, [run.hero]: (m.heard[run.hero] ?? 0) + rests(run) },
  };
}
/** Adds what a player has just seen to the collection. Call it with the run before and after every change of screen. Returns `m` itself when nothing is new. */
export function witness(m: Meta, before: Run | null, run: Run): Meta {
  const s = run.screen, old = before?.screen.k === 'combat' && before.screen.combat.over && s.k !== 'combat' ? before.screen.combat : null;
  const { seen } = m, enemies = { ...seen.enemies }, reactions = { ...seen.reactions };
  if (run.mode === 'duel') return m;
  if (s.k === 'combat') for (const id of FIGHTS[s.combat.fight]!.enemies) enemies[id] ??= 0;
  if (old) {
    if (old.over === 'win') for (const id of FIGHTS[old.fight]!.enemies) enemies[id] = (enemies[id] ?? 0) + 1;
    for (const [k, n] of Object.entries(old.made)) reactions[k] = (reactions[k] ?? 0) + n;
  }
  const shown = [...run.deck, ...(s.k === 'reward' ? s.cards : s.k === 'shop' ? s.cards.map(c => c.card) : [])].map(c => c.id);
  const fresh = [...new Set(shown)].filter(id => !seen.cards.includes(id) && CARDS[id]!.rarity !== 'junk');
  const same = !fresh.length && !old && Object.keys(enemies).length === Object.keys(seen.enemies).length;
  return same ? m : { ...m, seen: { enemies, cards: [...seen.cards, ...fresh], reactions } };
}

/** A stop counted across acts, in the length acts have now. A boss stays a boss, whatever the length. */
const furthest = (act: number, stop: number, stops: number) => act * STOPS + (stop === stops ? STOPS : stop);
export const bestText = (m: Meta) => m.wins ? `${m.wins} ${m.wins === 1 ? 'win' : 'wins'} in ${m.runs} runs`
  : `Best: act ${Math.min(LAST_ACT, Math.floor(Math.max(0, m.best - 1) / STOPS)) + 1}, stop ${(Math.max(1, m.best) - 1) % STOPS + 1}`;

export function parseMeta(text: string | null): Meta {
  try {
    const m = JSON.parse(text!) as Meta, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
    if (m?.v !== 1 || ![m.pearls, m.runs, m.wins, m.best].every(whole)) return newMeta();
    const levels = Object.fromEntries(UPGRADES.flatMap(u => { const n = m.levels?.[u.id]; return whole(n) && n ? [[u.id, Math.min(n, u.levels.length)]] : []; }));
    // Acts used to have nine stops.
    const long = whole(m.stops) && m.stops ? m.stops : 9, best = m.best && furthest(Math.floor((m.best - 1) / long), (m.best - 1) % long + 1, long);
    // Before there were heroes, every run was the Exile's.
    const old = m.played ?? { [FIRST_HERO]: m.runs }, played = Object.fromEntries(Object.keys(HEROES).flatMap(id => (whole(old[id]) && old[id] ? [[id, old[id]]] : [])));
    const count = (from: unknown, known: object) => Object.fromEntries(Object.entries(from ?? {}).filter(([k, n]) => k in known && whole(n))) as Record<string, number>;
    const seen = { enemies: count(m.seen?.enemies, ENEMIES), cards: (m.seen?.cards ?? []).filter(id => CARDS[id]), reactions: count(m.seen?.reactions, REACTIONS) };
    // Before the bar there were only the pearls in hand.
    let earned = whole(m.earned) ? m.earned : m.pearls, told = whole(m.told) ? Math.min(m.told, earned) : earned, own = count(m.own, HEROES);
    // Then there was a single one, all of it the Exile's. What it had opened stays open, and pearls on their way to its next level still are.
    if (!m.own) {
      const late = earned - told, old = climb(ONE_BAR_COSTS, told), open = fromOneBar(old.level);
      own = { [FIRST_HERO]: sum(OWN.slice(0, open.own)) };
      ({ told, own } = pour({ told: own[FIRST_HERO]! + sum(SHARED_COSTS.slice(0, open.shared)), own }, FIRST_HERO, old.into)); earned = told + late;
    }
    // Before memories were counted, a run was taken to hold two.
    const heard = m.heard ? count(m.heard, HEROES) : { ...(m.runs ? { [FIRST_HERO]: 0 } : {}), ...Object.fromEntries(Object.entries(played).map(([id, n]) => [id, n * 2])) };
    const goals = GOALS.filter(g => m.goals?.includes(g.id)).map(g => g.id), bottle = m.bottle && CARDS[m.bottle] ? m.bottle : null;
    return { ...m, best, stops: STOPS, earned, told, own, goals, bottle, levels, played, heard, seen };
  } catch { return newMeta(); }
}
