import type { CardDef, CardInst, CardStats, Power } from '../core/types.ts';

const [WATER, FIRE, ICE, LIGHTNING, WIND, EARTH] = [0, 1, 2, 3, 4, 5] as const;

const list: CardDef[] = [
  // The prototype's twelve, in their original order, all costing 1. Base numbers are checked by tests/parity.test.ts.
  { id: 'tidal-fist', name: 'Tidal Fist', element: WATER, rarity: 'starter', damage: 6, upgrade: { damage: 9 } },
  { id: 'flame-wave', name: 'Flame Wave', element: FIRE, rarity: 'starter', damage: 10, upgrade: { damage: 14 } },
  { id: 'ice-guard', name: 'Ice Guard', element: ICE, rarity: 'common', damage: 5, block: 3, upgrade: { damage: 7, block: 5 } },
  { id: 'sky-talon', name: 'Sky Talon', element: LIGHTNING, rarity: 'common', damage: 8, upgrade: { damage: 12 } },
  { id: 'gale-step', name: 'Gale Step', element: WIND, rarity: 'common', damage: 4, draw: 1, upgrade: { damage: 7 } },
  { id: 'rock-wall', name: 'Rock Wall', element: EARTH, rarity: 'common', damage: 2, block: 11, upgrade: { damage: 3, block: 15 } },
  { id: 'water-veil', name: 'Water Veil', element: WATER, rarity: 'starter', damage: 2, block: 6, upgrade: { damage: 4, block: 8 } },
  { id: 'foxfire', name: 'Foxfire', element: FIRE, rarity: 'common', damage: 6, draw: 1, upgrade: { damage: 9 } },
  { id: 'icicle-lance', name: 'Icicle Lance', element: ICE, rarity: 'common', damage: 8, upgrade: { damage: 12 } },
  { id: 'storm-ward', name: 'Storm Ward', element: LIGHTNING, rarity: 'common', damage: 4, block: 5, upgrade: { damage: 6, block: 7 } },
  { id: 'wind-cutter', name: 'Wind Cutter', element: WIND, rarity: 'common', damage: 7, block: 2, upgrade: { damage: 10, block: 3 } },
  { id: 'fault-line', name: 'Fault Line', element: EARTH, rarity: 'common', damage: 9, upgrade: { damage: 13 } },

  // New for the slice. Cards cost 1 action unless they say otherwise.
  // A card triggers one reaction at most, whatever it costs, so a 2-cost card needs well over twice a 1-cost card's numbers.
  // Keep 0-cost cards to a single element: two that react with each other could chain for free.
  { id: 'undertow', name: 'Undertow', element: WATER, rarity: 'common', hero: 'exile', damage: 7, perReaction: 8, upgrade: { damage: 9, perReaction: 11 } },
  { id: 'riptide', name: 'Riptide', element: WATER, rarity: 'rare', damage: 13, draw: 2, upgrade: { damage: 18 } },
  { id: 'kindled-oath', name: 'Kindled Oath', element: FIRE, rarity: 'common', damage: 9, block: 5, burn: 3, upgrade: { block: 8, burn: 4 } },
  { id: 'twin-embers', name: 'Twin Embers', element: FIRE, rarity: 'rare', hero: 'exile', cost: 2, damage: 17, hits: 2, upgrade: { hits: 3 } },
  { id: 'glacier-slam', name: 'Glacier Slam', element: ICE, rarity: 'rare', cost: 2, block: 8, blockDamage: 1, upgrade: { cost: 1 } },
  { id: 'cold-vigil', name: 'Cold Vigil', element: ICE, rarity: 'common', damage: 6, block: 4, linger: true, upgrade: { damage: 9, block: 6 } },
  { id: 'static-step', name: 'Static Step', element: LIGHTNING, rarity: 'rare', cost: 0, damage: 3, upgrade: { damage: 7 } },
  { id: 'thunderhead', name: 'Thunderhead', element: LIGHTNING, rarity: 'rare', cost: 3, damage: 64, once: true, upgrade: { damage: 84 } },
  { id: 'crosswind', name: 'Crosswind', element: WIND, rarity: 'common', damage: 8, weaken: 6, upgrade: { damage: 12, weaken: 8 } },
  { id: 'rising-gale', name: 'Rising Gale', element: WIND, rarity: 'common', damage: 8, block: 7, fan: 2, upgrade: { fan: 3 } },
  { id: 'landslide', name: 'Landslide', element: EARTH, rarity: 'common', damage: 8, blockDamage: 0.5, upgrade: { damage: 12 } },
  { id: 'cairn', name: 'Cairn', element: EARTH, rarity: 'common', cost: 2, block: 26, upgrade: { block: 34 } },

  // Conditions: worth more when they react, repeat the mark, open the turn, or meet a weakened or burning enemy.
  { id: 'breaker', name: 'Breaker', element: WATER, rarity: 'common', cost: 2, damage: 22, onReact: { block: 15 }, upgrade: { damage: 30 } },
  { id: 'ebb', name: 'Ebb', element: WATER, rarity: 'common', damage: 8, block: 6, onLow: { draw: 2 }, upgrade: { damage: 11, block: 8 } },
  { id: 'healing-spring', name: 'Healing Spring', element: WATER, rarity: 'common', damage: 10, heal: 8, once: true, upgrade: { heal: 12 } },
  { id: 'cinder-palm', name: 'Cinder Palm', element: FIRE, rarity: 'common', damage: 12, onSame: { damage: 12, block: 8 }, upgrade: { damage: 16, onSame: { damage: 16, block: 8 } } },
  { id: 'immolate', name: 'Immolate', element: FIRE, rarity: 'common', cost: 2, damage: 36, vapor: 3, upgrade: { vapor: 4 } },
  { id: 'backdraft', name: 'Backdraft', element: FIRE, rarity: 'common', hero: 'exile', damage: 10, ignite: true, upgrade: { ember: 2 } },
  { id: 'hailfall', name: 'Hailfall', element: ICE, rarity: 'common', damage: 5, onReact: { draw: 1 }, upgrade: { damage: 9 } },
  { id: 'mirror-ice', name: 'Mirror Ice', element: ICE, rarity: 'common', block: 6, opener: { block: 4 }, upgrade: { block: 9 } },
  { id: 'avalanche', name: 'Avalanche', element: ICE, rarity: 'rare', cost: 3, damage: 32, block: 12, upgrade: { damage: 42, block: 16 } },
  { id: 'arc-lash', name: 'Arc Lash', element: LIGHTNING, rarity: 'common', hero: 'exile', damage: 5, onReact: { damage: 6 }, upgrade: { damage: 7, onReact: { damage: 8 } } },
  { id: 'blinding-flash', name: 'Blinding Flash', element: LIGHTNING, rarity: 'common', cost: 2, damage: 26, weaken: 8, upgrade: { damage: 34, weaken: 10 } },
  { id: 'overcharge', name: 'Overcharge', element: LIGHTNING, rarity: 'common', gain: 2, once: true, upgrade: { gain: 3 } },
  { id: 'feather-fall', name: 'Feather Fall', element: WIND, rarity: 'common', block: 8, draw: 1, onBurn: { block: 8 }, upgrade: { block: 11 } },
  { id: 'slipstream', name: 'Slipstream', element: WIND, rarity: 'common', damage: 10, draw: 1, onSame: { block: 10 }, upgrade: { damage: 13, onSame: { block: 14 } } },
  { id: 'tempest-kata', name: 'Tempest Kata', element: WIND, rarity: 'rare', hero: 'exile', power: 'kata', upgrade: { cost: 0 } },
  { id: 'stone-fist', name: 'Stone Fist', element: EARTH, rarity: 'common', hero: 'exile', damage: 10, onReact: { block: 5 }, upgrade: { damage: 14, onReact: { block: 7 } } },
  { id: 'sand-veil', name: 'Sand Veil', element: EARTH, rarity: 'common', damage: 4, block: 6, weaken: 4, upgrade: { damage: 6, block: 8, weaken: 6 } },
  { id: 'monolith', name: 'Monolith', element: EARTH, rarity: 'common', cost: 2, damage: 18, block: 13, upgrade: { damage: 24, block: 17 } },

  // One per element that hits both enemies.
  { id: 'flood', name: 'Flood', element: WATER, rarity: 'common', damage: 11, onSame: { block: 9 }, sweep: true, upgrade: { damage: 15, onSame: { block: 13 } } },
  { id: 'ember-rain', name: 'Ember Rain', element: FIRE, rarity: 'common', damage: 10, burn: 2, sweep: true, upgrade: { damage: 13, burn: 3 } },
  { id: 'frostfall', name: 'Frostfall', element: ICE, rarity: 'common', damage: 5, block: 3, sweep: true, upgrade: { damage: 8, block: 5 } },
  { id: 'chain-arc', name: 'Chain Arc', element: LIGHTNING, rarity: 'common', damage: 8, sweep: true, upgrade: { damage: 11 } },
  { id: 'scything-gale', name: 'Scything Gale', element: WIND, rarity: 'common', damage: 8, steal: 1, sweep: true, upgrade: { steal: 2 } },
  { id: 'quake', name: 'Quake', element: EARTH, rarity: 'common', cost: 2, damage: 16, block: 9, sweep: true, upgrade: { damage: 21, block: 12 } },
  // One per element that puts an effect on both, and two rare powers that began that way.
  { id: 'sea-fog', name: 'Sea Fog', element: WATER, rarity: 'common', damage: 5, block: 5, weaken: 4, sweep: true, upgrade: { damage: 8, block: 7, weaken: 6 } },
  { id: 'wildfire-hymn', name: 'Wildfire Hymn', element: FIRE, rarity: 'rare', power: 'hymn', upgrade: { cost: 0 } },
  { id: 'absolute-zero', name: 'Absolute Zero', element: ICE, rarity: 'rare', cost: 3, freeze: true, once: true, sweep: true, upgrade: { cost: 2 } },
  { id: 'static-field', name: 'Static Field', element: LIGHTNING, rarity: 'common', damage: 5, onReact: { draw: 1 }, sweep: true, upgrade: { damage: 8 } },
  { id: 'howling-dark', name: 'Howling Dark', element: WIND, rarity: 'rare', power: 'howl', upgrade: { cost: 0 } },
  { id: 'rockslide', name: 'Rockslide', element: EARTH, rarity: 'common', damage: 6, blockDamage: 0.5, sweep: true, upgrade: { damage: 10 } },

  // Powers: one per element. They cost tempo now and change the rest of the fight.
  { id: 'deep-current', name: 'Deep Current', element: WATER, rarity: 'rare', power: 'current', upgrade: { cost: 0 } },
  { id: 'pyre-heart', name: 'Pyre Heart', element: FIRE, rarity: 'rare', power: 'pyre', upgrade: { cost: 0 } },
  { id: 'rime-plate', name: 'Rime Plate', element: ICE, rarity: 'rare', cost: 2, power: 'rime', upgrade: { cost: 1 } },
  { id: 'stormheart', name: 'Stormheart', element: LIGHTNING, rarity: 'rare', power: 'storm', upgrade: { cost: 0 } },
  { id: 'second-wind', name: 'Second Wind', element: WIND, rarity: 'rare', power: 'breath', upgrade: { cost: 0 } },
  { id: 'bedrock', name: 'Bedrock', element: EARTH, rarity: 'rare', cost: 2, block: 16, power: 'bedrock', upgrade: { cost: 1 } },

  // The Exile: break links with reactions, then decide what to spend them on. Six cards above are his too.
  { id: 'haymaker', name: 'Haymaker', element: FIRE, rarity: 'starter', hero: 'exile', damage: 6, spend: { damage: 4 }, upgrade: { damage: 8, spend: { damage: 6 } } },
  { id: 'break-water', name: 'Break Water', element: WATER, rarity: 'common', hero: 'exile', damage: 7, block: 6, prime: 12, upgrade: { damage: 9, draw: 1 } },
  { id: 'cold-shackles', name: 'Cold Shackles', element: ICE, rarity: 'common', hero: 'exile', damage: 4, block: 4, spend: { block: 3 }, upgrade: { damage: 7, block: 6, spend: { block: 4 } } },
  { id: 'loose-chain', name: 'Loose Chain', element: WIND, rarity: 'common', hero: 'exile', damage: 11, meter: 1, upgrade: { damage: 15 } },
  { id: 'running-start', name: 'Running Start', element: LIGHTNING, rarity: 'common', hero: 'exile', damage: 5, opener: { meter: 1 }, upgrade: { damage: 7, opener: { meter: 2 } } },
  { id: 'shackle-swing', name: 'Shackle Swing', element: EARTH, rarity: 'common', hero: 'exile', cost: 2, damage: 19, meter: 1, sweep: true, upgrade: { damage: 25 } },
  { id: 'last-link', name: 'Last Link', element: EARTH, rarity: 'rare', hero: 'exile', cost: 2, damage: 20, spend: { damage: 9 }, once: true, upgrade: { damage: 25, spend: { damage: 12 } } },
  { id: 'open-road', name: 'Open Road', element: WIND, rarity: 'rare', hero: 'exile', meter: 1, power: 'road', upgrade: { cost: 0 } },

  /** Shuffled into your deck by some enemies. Never offered. */
  { id: 'grit', name: 'Sea Grit', element: WATER, rarity: 'junk', inert: true, once: true, upgrade: {} },
];
/** Short versions, printed on the card itself. */
export const POWER_LINE: Record<Power, string> = {
  current: 'React: +3 Block', pyre: 'Fire hits: +10', rime: '+5 Block each turn', storm: '+1 action each turn', breath: 'Third card: +1 action', bedrock: 'Block stays', road: 'Breaks a link every turn',
  howl: 'Weaken hurts', hymn: 'React: +Burn damage', kata: 'First Repeat: +1 action',
};
export const POWERS: Record<Power, string> = {
  current: 'Each reaction gives 3 Block.',
  pyre: 'Your Fire hits deal 10 more damage.',
  rime: 'Gain 5 Block at the end of each turn.',
  storm: '+1 action each turn.',
  breath: 'Your third card each turn gives 1 action.',
  bedrock: 'You keep unused Block between turns.',
  road: 'Breaks 1 link at the start of each turn.',
  howl: 'When you lower an enemy’s attack, it takes that much damage.',
  hymn: 'Each reaction on a burning enemy also deals its Burn damage.',
  kata: 'Your first Resonance (same element twice) each turn gives 1 action.',
};

export const CARDS: Record<string, CardDef> = Object.fromEntries(list.map(c => [c.id, c]));
export const CARD_LIST = list;

const NONE: CardStats = { damage: 0, block: 0, draw: 0, cost: 1, weaken: 0, burn: 0, perReaction: 0, blockDamage: 0, linger: false, once: false, gain: 0, heal: 0, onReact: {}, onSame: {}, opener: {}, meter: 0, spend: null, power: null, inert: false, sweep: false, freeze: false, vapor: 2, prime: 0, hits: 1, fan: 1, ignite: false, ember: 0, steal: 0, onLow: {}, onBurn: {} };
const cache = new Map<string, CardDef & CardStats>();
export function stats(c: Pick<CardInst, 'id' | 'up'>): CardDef & CardStats {
  const key = c.up ? `${c.id}+` : c.id;
  let s = cache.get(key);
  if (!s) {
    const def = CARDS[c.id];
    if (!def) throw new Error(`Unknown card: ${c.id}`);
    cache.set(key, (s = { ...NONE, ...def, ...(c.up ? def.upgrade : {}) }));
  }
  return s;
}
/** Nothing on the card goes at an enemy: Block, cards, actions or a lasting power. It is played on yourself. Its element still lands on the enemy you aim at. */
export const onSelf = (c: CardStats) => !c.sweep && !c.freeze && ![c.damage, c.blockDamage, c.perReaction, c.weaken, c.burn, c.ignite, c.steal, c.fan > 1].some(Boolean) && ![c.onReact, c.onSame, c.opener, c.onLow, c.onBurn, c.spend].some(b => b?.damage || b?.burn);
export const cardName = (c: Pick<CardInst, 'id' | 'up'>) => stats(c).name + (c.up ? '+' : '');
