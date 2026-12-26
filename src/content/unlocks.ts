/**
 * What pearls open. Every pearl a player ever earns goes into a bar, and spending them never lowers it.
 * There are two kinds: one bar that every hero shares, and a short one for each hero's own cards. A pearl goes to whichever of the two
 * asks less for its next level, so there is always just one to look at, and a new hero opens their own cards soon, however full the shared bar is.
 * Nothing here makes anyone stronger: it only widens what a run can hold. Strength is for sale at the Lighthouse.
 */
export interface Level {
  /** Pearls from the level before. */
  cost: number;
  cards?: string[];
  relics?: string[];
}
/** For every hero, whoever earns it. No hero's own cards belong here. The first level costs no more than FIRST_PEARLS, so the first run always opens something. */
export const SHARED: Level[] = [
  { cost: 10, cards: ['breaker', 'immolate'] },
  { cost: 24, relics: ['gull-feather', 'choir-mask'] },
  { cost: 36, cards: ['healing-spring', 'overcharge'] },
  { cost: 42, relics: ['iron-keel', 'mirror-shard'] },
  { cost: 48, cards: ['glacier-slam', 'cold-vigil'] },
  { cost: 54, cards: ['static-step', 'deep-current'] },
  { cost: 60, relics: ['cork-charm', 'lead-coin'] },
  { cost: 72, cards: ['avalanche', 'stormheart', 'bedrock'] },
  { cost: 78, cards: ['burn-it-all', 'absolution'] },
  { cost: 84, cards: ['brittle', 'skyfall', 'last-rites'] },
];
/** What each set of a hero's own cards costs, the same for every hero: the sets are `unlocks` in heroes.ts. */
export const OWN = [14, 30, 50];

/** How many levels are open: the hero's own, and those every hero shares. */
export interface Open { own: number; shared: number }
export const NOTHING: Open = { own: 0, shared: 0 }, EVERYTHING: Open = { own: OWN.length, shared: SHARED.length };

/** Saves from when there was a single bar only know its level. Whatever was open then still is. */
const ONE_BAR: [own: number, shared: number][] = [[0, 0], [0, 1], [0, 2], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [3, 6], [3, 7], [3, 8], [3, 8]];
export const ONE_BAR_COSTS = [10, 24, 30, 36, 40, 44, 48, 52, 56, 60, 64];
export const fromOneBar = (level: number): Open => { const [own, shared] = ONE_BAR[Math.min(level, ONE_BAR.length - 1)]!; return { own, shared }; };
