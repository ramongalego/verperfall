import type { Element } from '../core/types.ts';

export const ELEMENTS = ['Water', 'Fire', 'Ice', 'Lightning', 'Wind', 'Earth'] as const;
export const ALL: Element[] = [0, 1, 2, 3, 4, 5];
export const pairKey = (a: Element, b: Element) => (a < b ? `${a}${b}` : `${b}${a}`);

/** Keyed by the two elements in ascending order. The numbers themselves live in core/combat.ts. */
export const REACTIONS: Record<string, { name: string; text: string }> = {
  '01': { name: 'Vaporise', text: 'Double the hit.' },
  '02': { name: 'Freeze', text: 'Cancel the enemy turn.' },
  '03': { name: 'Conduction', text: 'Add 8 damage.' },
  '04': { name: 'Mist', text: 'Reduce the attack by 7.' },
  '05': { name: 'Mudslide', text: 'Gain 8 Block.' },
  '12': { name: 'Melt', text: 'Remove armour and add 6 damage.' },
  '13': { name: 'Overload', text: 'Add 11 damage.' },
  '14': { name: 'Wildfire', text: 'Burn: 6 damage at this turn end and the next. It does not add up.' },
  '15': { name: 'Magma', text: 'Deal 10 at turn end.' },
  '23': { name: 'Shatter', text: 'Add 13 damage.' },
  '24': { name: 'Blizzard', text: 'Halve the attack.' },
  '25': { name: 'Permafrost', text: 'Gain 10 Block.' },
  '34': { name: 'Tempest', text: 'Draw two cards.' },
  '35': { name: 'Grounding', text: 'Gain 6 Block and add 4 damage.' },
  '45': { name: 'Sandstorm', text: 'Reduce the attack by 5 and draw one.' },
};
