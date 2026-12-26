/** Permanent upgrades, bought with pearls between runs. New cards and relics come from the pearl bar instead: see unlocks.ts. */
export interface Upgrade {
  /** Also its picture: `lighthouse/<id>`. */
  id: string; name: string;
  /** What each level gives, in order. */
  levels: { cost: number; text: string }[];
}
const once = (cost: number, text: string) => [{ cost, text }];
export const UPGRADES: Upgrade[] = [
  { id: 'hide', name: 'Salted Hide', levels: [12, 25, 45].map((cost, i) => ({ cost, text: `Start with ${(i + 1) * 4} more health` })) },
  { id: 'purse', name: 'Dead Man’s Purse', levels: [10, 20, 35].map((cost, i) => ({ cost, text: `Start with ${(i + 1) * 35} more gold` })) },
  { id: 'hands', name: 'Practised Hands', levels: [20, 35, 55].map((cost, i) => ({ cost, text: `Start with ${['one upgraded card', 'two upgraded cards', 'three upgraded cards'][i]}` })) },
  { id: 'eye', name: 'Keen Eye', levels: [15, 25, 40].map((cost, i) => ({ cost, text: `Redraw a card reward ${['once', 'twice', 'three times'][i]} per run` })) },
  { id: 'hearth', name: 'Warm Hearth', levels: [10, 20, 35].map((cost, i) => ({ cost, text: `Resting heals ${(i + 1) * 5}% more` })) },
  { id: 'breath', name: 'Second Breath', levels: once(70, 'Once per run, survive a lethal hit with 30% of your health') },
  { id: 'casket', name: 'Saint’s Casket', levels: once(15, 'Choose your starting relic from four instead of three') },
  { id: 'spyglass', name: 'Spyglass', levels: once(15, 'Point at a stop on the map to see who waits after it') },
  { id: 'bottle', name: 'Message in a Bottle', levels: once(25, 'When a run ends, keep one of its cards for the next') },
  { id: 'page', name: 'Torn Page', levels: once(20, 'The merchant removes your first card for free') },
  { id: 'spade', name: 'Long Spade', levels: once(30, 'Elites let you choose from three relics instead of two') },
  { id: 'bowl', name: 'Beggar’s Bowl', levels: once(12, 'Taking no card gives you 15 gold') },
];
