import type { HeroDef } from '../core/types.ts';

/** Small things to try for. Each pays once, in whichever run it is met, whether or not it was on show. When it counts as met is in core/goals.ts. */
export interface Goal { id: string; pearls: number; text: string | ((hero: HeroDef) => string) }
/** Easier ones first: the first few still to do are the ones on show. */
export const GOALS: Goal[] = [
  { id: 'finisher', pearls: 3, text: h => `Use ${h.finisher.name}` },
  { id: 'elite', pearls: 3, text: 'Beat an elite' },
  { id: 'untouched', pearls: 4, text: 'Win a fight without losing health' },
  { id: 'freeze', pearls: 3, text: 'Freeze an enemy before it attacks' },
  { id: 'mixes', pearls: 4, text: 'Use four different mixes in one turn' },
  { id: 'quick', pearls: 4, text: 'Win a fight in two turns' },
  { id: 'wall', pearls: 4, text: 'Block all of an attack of 20 or more' },
  { id: 'boss', pearls: 6, text: 'Beat the boss of act one' },
  { id: 'heavy', pearls: 5, text: 'Deal 100 damage in one blow' },
  { id: 'pair', pearls: 5, text: 'Beat two enemies in the same turn' },
  { id: 'strong', pearls: 8, text: 'Beat a boss and keep half your health' },
  { id: 'small', pearls: 8, text: 'Beat a boss with 14 cards or fewer' },
];
