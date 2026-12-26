import { CAST, FIRST_HERO, HEROES } from '../content/heroes.ts';
import { GOALS, type Goal } from '../content/goals.ts';
import { UPGRADES } from '../content/lighthouse.ts';
import { TRACK } from '../content/unlocks.ts';
import { FIGHTS, ENEMIES } from '../content/enemies.ts';
import { CARDS } from '../content/cards.ts';
import { REACTIONS } from '../content/elements.ts';
import { LAST_ACT, pearls, STOPS, type Run } from './run.ts';

/** What stays with the player between runs. */
export interface Meta { v: 1;
  /** To spend at the Lighthouse. */
  pearls: number;
  /** Every pearl ever earned: this fills the bar. `told` is how far the player has watched it fill. */
  earned: number; told: number;
  /** Goals met, by id. Each pays once. */
  goals: string[];
  /** The card kept for the next run, with the Message in a Bottle. */
  bottle: string | null;
  /** Lighthouse upgrades. */
  levels: Record<string, number>;
  runs: number; wins: number; /** Furthest stop reached, counted across acts. */ best: number;
  /** Finished runs per hero that count towards the next hero. */
  played: Record<string, number>;
  /** For the collection. How often each enemy was beaten (0: only met), every card held or offered, and how often each reaction was used. */
  seen: { enemies: Record<string, number>; cards: string[]; reactions: Record<string, number> };
}
export const newMeta = (): Meta => ({ v: 1, pearls: 0, earned: 0, told: 0, goals: [], bottle: null, levels: {}, runs: 0, wins: 0, best: 0, played: {}, seen: { enemies: {}, cards: [], reactions: {} } });

/** Where the pearl bar stands: its level, the pearls in it, and what the next level costs. Null once everything is open. */
export function bar(earned: number): { level: number; into: number; cost: number | null } {
  let level = 0;
  for (; level < TRACK.length && earned >= TRACK[level]!.cost; level++) earned -= TRACK[level]!.cost;
  return { level, into: earned, cost: TRACK[level]?.cost ?? null };
}
/** Whether a hero can be played. 'locked' until a run with the one before them is finished, 'coming' when that is done but they are not in the game yet. */
export function access(m: Meta, hero: string): 'open' | 'locked' | 'coming' {
  const before = CAST[CAST.indexOf(hero) - 1];
  return before && !m.played[before] ? 'locked' : HEROES[hero] ? 'open' : 'coming';
}
/** Quitting straight away should not unlock anything. */
const counts = (run: Run) => run.tally.fights >= 3 || (run.screen.k === 'end' && run.screen.won);
/** The goals a run met for the first time. */
export const newGoals = (m: Meta, run: Run) => GOALS.filter(g => run.feats.includes(g.id) && !m.goals.includes(g.id));
/** What to aim for next. */
export const openGoals = (m: Meta, n = 3) => GOALS.filter(g => !m.goals.includes(g.id)).slice(0, n);
export const goalText = (g: Goal, hero = FIRST_HERO) => (typeof g.text === 'string' ? g.text : g.text(HEROES[hero]!));
/** Everything a finished run pays, row by row. `m` is what the player had before it. */
export const payout = (m: Meta, run: Run): { label: string; amount: number; goal?: true }[] => [...pearls(run, !m.runs), ...newGoals(m, run).map(g => ({ label: goalText(g, run.hero), amount: g.pearls, goal: true as const }))];

export const nextLevel = (m: Meta, id: string) => UPGRADES.find(u => u.id === id)?.levels[m.levels[id] ?? 0] ?? null;
export function buy(m: Meta, id: string): Meta {
  const next = nextLevel(m, id);
  if (!next || next.cost > m.pearls) return m;
  return { ...m, pearls: m.pearls - next.cost, levels: { ...m.levels, [id]: (m.levels[id] ?? 0) + 1 } };
}
/** Adds a finished run. The caller must do this once per run. `told` is false for a run that ends without its last screen: the bar catches up after the next one. */
export function bank(m: Meta, run: Run, told = true): Meta {
  const won = run.screen.k === 'end' && run.screen.won, got = payout(m, run).reduce((n, x) => n + x.amount, 0), earned = m.earned + got;
  return {
    ...m, pearls: m.pearls + got, earned, told: told ? earned : m.told, goals: [...m.goals, ...newGoals(m, run).map(g => g.id)], runs: m.runs + 1, wins: m.wins + (won ? 1 : 0),
    best: Math.max(m.best, run.behind + run.path.length),
    played: counts(run) ? { ...m.played, [run.hero]: (m.played[run.hero] ?? 0) + 1 } : m.played,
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

export const bestText = (m: Meta) => m.wins ? `${m.wins} ${m.wins === 1 ? 'win' : 'wins'} in ${m.runs} runs`
  : `Best: act ${Math.min(LAST_ACT, Math.floor(Math.max(0, m.best - 1) / STOPS)) + 1}, stop ${(Math.max(1, m.best) - 1) % STOPS + 1}`;

export function parseMeta(text: string | null): Meta {
  try {
    const m = JSON.parse(text!) as Meta, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
    if (m?.v !== 1 || ![m.pearls, m.runs, m.wins, m.best].every(whole)) return newMeta();
    const levels = Object.fromEntries(UPGRADES.flatMap(u => { const n = m.levels?.[u.id]; return whole(n) && n ? [[u.id, Math.min(n, u.levels.length)]] : []; }));
    // Before there were heroes, every run was the Exile's.
    const old = m.played ?? { [FIRST_HERO]: m.runs }, played = Object.fromEntries(Object.keys(HEROES).flatMap(id => (whole(old[id]) && old[id] ? [[id, old[id]]] : [])));
    const count = (from: unknown, known: object) => Object.fromEntries(Object.entries(from ?? {}).filter(([k, n]) => k in known && whole(n))) as Record<string, number>;
    const seen = { enemies: count(m.seen?.enemies, ENEMIES), cards: (m.seen?.cards ?? []).filter(id => CARDS[id]), reactions: count(m.seen?.reactions, REACTIONS) };
    // Before the bar there were only the pearls in hand.
    const earned = whole(m.earned) ? m.earned : m.pearls, told = whole(m.told) ? Math.min(m.told, earned) : earned;
    const goals = GOALS.filter(g => m.goals?.includes(g.id)).map(g => g.id), bottle = m.bottle && CARDS[m.bottle] ? m.bottle : null;
    return { ...m, earned, told, goals, bottle, levels, played, seen };
  } catch { return newMeta(); }
}
