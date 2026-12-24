import { FIRST_HERO, HEROES } from '../content/heroes.ts';
import { UPGRADES } from '../content/lighthouse.ts';
import { LAST_ACT, pearls, STOPS, type Run } from './run.ts';

/** What stays with the player between runs. */
export interface Meta { v: 1; pearls: number; levels: Record<string, number>; runs: number; wins: number; /** Furthest stop reached, counted across acts. */ best: number;
  /** Finished runs per hero that count towards unlocks. */
  played: Record<string, number>;
}
export const newMeta = (): Meta => ({ v: 1, pearls: 0, levels: {}, runs: 0, wins: 0, best: 0, played: {} });

/** How many sets of a hero's own cards are open. */
export const rank = (m: Meta, hero: string) => Math.min(m.played[hero] ?? 0, HEROES[hero]!.unlocks.length);
/** Quitting straight away should not unlock anything. */
const counts = (run: Run) => run.tally.fights >= 3 || (run.screen.k === 'end' && run.screen.won);
/** The cards a finished run opened, to announce at its end. `m` is what the player has after it. */
export const opened = (m: Meta, run: Run): string[] => (counts(run) ? HEROES[run.hero]!.unlocks[(m.played[run.hero] ?? 0) - 1] : undefined) ?? [];

export const nextLevel = (m: Meta, id: string) => UPGRADES.find(u => u.id === id)?.levels[m.levels[id] ?? 0] ?? null;
export function buy(m: Meta, id: string): Meta {
  const next = nextLevel(m, id);
  if (!next || next.cost > m.pearls) return m;
  return { ...m, pearls: m.pearls - next.cost, levels: { ...m.levels, [id]: (m.levels[id] ?? 0) + 1 } };
}
/** Adds a finished run. The caller must do this once per run. */
export function bank(m: Meta, run: Run): Meta {
  const won = run.screen.k === 'end' && run.screen.won;
  return {
    ...m, pearls: m.pearls + pearls(run).reduce((n, x) => n + x.amount, 0), runs: m.runs + 1, wins: m.wins + (won ? 1 : 0),
    best: Math.max(m.best, run.behind + run.path.length),
    played: counts(run) ? { ...m.played, [run.hero]: (m.played[run.hero] ?? 0) + 1 } : m.played,
  };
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
    return { ...m, levels, played };
  } catch { return newMeta(); }
}
