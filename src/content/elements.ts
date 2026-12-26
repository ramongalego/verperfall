import type { Element } from '../core/types.ts';

export const ELEMENTS = ['Water', 'Fire', 'Ice', 'Lightning', 'Wind', 'Earth'] as const;
export const ALL: Element[] = [0, 1, 2, 3, 4, 5];
export const pairKey = (a: Element, b: Element) => (a < b ? `${a}${b}` : `${b}${a}`);

/** Keyed by the two elements in ascending order. `weak` is what the second use in a turn still does. The numbers themselves live in core/combat.ts. */
export const REACTIONS: Record<string, { name: string; text: string; weak: string }> = {
  '01': { name: 'Vaporize', text: 'Double damage.', weak: '+50% damage.' },
  '02': { name: 'Freeze', text: 'The enemy skips its turn.', weak: 'Halve its attack.' },
  '03': { name: 'Conduction', text: '+8 damage.', weak: '+4 damage.' },
  '04': { name: 'Mist', text: 'Lower its attack by 7.', weak: 'Lower its attack by 4.' },
  '05': { name: 'Mudslide', text: '+8 Block.', weak: '+4 Block.' },
  '12': { name: 'Melt', text: '+6 damage. Removes armor.', weak: '+3 damage. Halves armor.' },
  '13': { name: 'Overload', text: '+11 damage.', weak: '+6 damage.' },
  '14': { name: 'Wildfire', text: 'Burn: 6 damage a turn for 2 turns.', weak: 'Burn lasts 1 more turn.' },
  '15': { name: 'Magma', text: '10 damage at the end of the turn.', weak: '5 damage at the end of the turn.' },
  '23': { name: 'Shatter', text: '+13 damage.', weak: '+7 damage.' },
  '24': { name: 'Blizzard', text: 'Halve its attack.', weak: 'Lower its attack by 25%.' },
  '25': { name: 'Permafrost', text: '+10 Block.', weak: '+5 Block.' },
  '34': { name: 'Tempest', text: 'Draw 2 cards.', weak: 'Draw 1 card.' },
  '35': { name: 'Grounding', text: '+4 damage, +6 Block.', weak: '+2 damage, +3 Block.' },
  '45': { name: 'Sandstorm', text: 'Lower its attack by 5. Draw 1 card.', weak: 'Lower its attack by 3. Draw 1 card.' },
};
