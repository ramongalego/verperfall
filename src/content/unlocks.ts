/**
 * What the pearl bar opens, level by level. Every pearl a player ever earns fills it, and spending them never lowers it.
 * Nothing on it makes anyone stronger: it only widens what a run can hold. Strength is for sale at the Lighthouse.
 */
export interface Level {
  /** Pearls from the level before. */
  cost: number;
  cards?: string[];
  relics?: string[];
  /** Opens the next set of every hero's own cards: see `unlocks` in heroes.ts. */
  own?: true;
}
/** The first level costs no more than FIRST_PEARLS, so the first run always opens something. */
export const TRACK: Level[] = [
  { cost: 10, cards: ['breaker', 'immolate'] },
  { cost: 24, relics: ['gull-feather', 'choir-mask'] },
  { cost: 30, own: true },
  { cost: 36, cards: ['healing-spring', 'overcharge'] },
  { cost: 40, relics: ['iron-keel', 'mirror-shard'] },
  { cost: 44, cards: ['glacier-slam', 'cold-vigil'] },
  { cost: 48, own: true },
  { cost: 52, cards: ['static-step', 'deep-current'] },
  { cost: 56, relics: ['cork-charm', 'lead-coin'] },
  { cost: 60, cards: ['tempest-kata', 'avalanche'] },
  { cost: 64, cards: ['stormheart', 'bedrock'] },
];
