/** Permanent upgrades, bought with pearls between runs. New cards and relics come from the pearl bar instead: see unlocks.ts. */
export interface Upgrade {
  /** Also its picture: `lighthouse/<id>`. */
  id: string; name: string;
  /** What each level gives, in order. */
  levels: { cost: number; text: string }[];
}
const once = (cost: number, text: string) => [{ cost, text }];
export const UPGRADES: Upgrade[] = [
  { id: 'hide', name: 'Salted Hide', levels: [12, 25, 45].map((cost, i) => ({ cost, text: `Start with ${(i + 1) * 4} more HP` })) },
  { id: 'purse', name: 'Dead Man’s Purse', levels: [10, 20, 35].map((cost, i) => ({ cost, text: `Start with ${(i + 1) * 35} more gold` })) },
  { id: 'hands', name: 'Practiced Hands', levels: [20, 35, 55].map((cost, i) => ({ cost, text: `Start with ${i + 1} upgraded card${i ? 's' : ''}` })) },
  { id: 'eye', name: 'Keen Eye', levels: [15, 25, 40].map((cost, i) => ({ cost, text: `Redraw a card reward ${['once', 'twice', '3 times'][i]} per run` })) },
  { id: 'hearth', name: 'Warm Hearth', levels: [10, 20, 35].map((cost, i) => ({ cost, text: `Resting heals ${(i + 1) * 5}% more HP` })) },
  { id: 'breath', name: 'Second Breath', levels: once(70, 'Once per run, survive a lethal hit with 30% HP') },
  { id: 'casket', name: 'Saint’s Casket', levels: once(15, 'Choose from 4 starting relics instead of 3') },
  { id: 'spyglass', name: 'Spyglass', levels: once(15, 'Point at a stop on the map to see the enemies after it') },
  { id: 'bottle', name: 'Message in a Bottle', levels: once(25, 'When a run ends, keep 1 card for the next run') },
  { id: 'page', name: 'Torn Page', levels: once(20, 'Your first card removal each run is free') },
  { id: 'spade', name: 'Long Spade', levels: once(30, 'Elites offer 3 relics instead of 2') },
  { id: 'bowl', name: 'Beggar’s Bowl', levels: once(12, 'Skipping a card reward gives 15 gold') },
];
