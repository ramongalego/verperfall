/** Permanent progress, bought with pearls between runs. */
export interface Upgrade {
  id: string; name: string;
  /** What each level gives, in order. */
  levels: { cost: number; text: string }[];
}
export const UPGRADES: Upgrade[] = [
  { id: 'hide', name: 'Salted Hide', levels: [10, 20, 35, 55, 80].map((cost, i) => ({ cost, text: `${(i + 1) * 4} more maximum HP` })) },
  { id: 'purse', name: 'Dead Man’s Purse', levels: [10, 25, 45].map((cost, i) => ({ cost, text: `Start with ${(i + 1) * 35} more gold` })) },
  { id: 'hands', name: 'Practised Hands', levels: [20, 40, 70].map((cost, i) => ({ cost, text: `Start with ${i + 1} upgraded card${i ? 's' : ''}` })) },
  { id: 'eye', name: 'Keen Eye', levels: [15, 35, 60].map((cost, i) => ({ cost, text: `Redraw a card reward ${['once', 'twice', 'three times'][i]} per run` })) },
  { id: 'hearth', name: 'Warm Hearth', levels: [15, 35, 60].map((cost, i) => ({ cost, text: `Resting heals ${(i + 1) * 5}% more` })) },
  { id: 'folio', name: 'Drowned Folio', levels: [
    { cost: 12, text: 'Adds Breaker, Healing Spring, Immolate and Overcharge to the cards you can find' },
    { cost: 25, text: 'Adds Glacier Slam, Cold Vigil, Static Step and Deep Current' },
    { cost: 45, text: 'Adds Tempest Kata, Avalanche, Stormheart and Bedrock' },
  ] },
  { id: 'reliquary', name: 'Reliquary Key', levels: [
    { cost: 20, text: 'Adds Gull Feather, Choir Mask and Mirror Shard to the relics you can find' },
    { cost: 40, text: 'Adds Iron Keel, Cork Charm and Lead Coin' },
  ] },
  { id: 'breath', name: 'Second Breath', levels: [{ cost: 90, text: 'Once per run, survive a lethal hit with 30% of your HP' }] },
];
/** What each level of the two unlocking upgrades opens. */
export const FOLIO = [['breaker', 'healing-spring', 'immolate', 'overcharge'], ['glacier-slam', 'cold-vigil', 'static-step', 'deep-current'], ['tempest-kata', 'avalanche', 'stormheart', 'bedrock']];
export const RELIQUARY = [['gull-feather', 'choir-mask', 'mirror-shard'], ['iron-keel', 'cork-charm', 'lead-coin']];
