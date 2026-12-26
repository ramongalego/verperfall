import type { HeroDef } from '../core/types.ts';

/** Small things to try for. Each pays once, in whichever run it is met, whether or not it was on show. When it counts as met is in core/goals.ts. */
export interface Goal { id: string; pearls: number; text: string | ((hero: HeroDef) => string) }
/** Easier ones first: the first few still to do are the ones on show. */
export const GOALS: Goal[] = [
  { id: 'finisher', pearls: 3, text: h => `Use ${h.finisher.name}` },
  { id: 'elite', pearls: 3, text: 'Beat an elite' },
  { id: 'untouched', pearls: 4, text: 'Win a fight without losing HP' },
  { id: 'freeze', pearls: 3, text: 'Freeze an enemy before it attacks' },
  { id: 'mixes', pearls: 4, text: 'Use 4 different reactions in one turn' },
  { id: 'quick', pearls: 4, text: 'Win a fight in 2 turns' },
  { id: 'wall', pearls: 4, text: 'Fully block an attack of 20 or more' },
  { id: 'boss', pearls: 6, text: 'Beat the act 1 boss' },
  { id: 'heavy', pearls: 5, text: 'Deal 100 damage with one card' },
  { id: 'pair', pearls: 5, text: 'Beat 2 enemies in the same turn' },
  { id: 'strong', pearls: 8, text: 'Beat a boss with half your HP left' },
  { id: 'small', pearls: 8, text: 'Beat a boss with 18 cards or fewer' },
];
