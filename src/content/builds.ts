import type { Element } from '../core/types.ts';

/**
 * Ways to build a deck, described in docs/HEROES.md. The game never names them. It only makes sure that a run that has begun one
 * keeps finding cards for it, and that a chest holds a relic for it (`leaning`, `offer` and `treasure` in core/run.ts).
 * A new card that serves a build belongs in its list.
 */
export interface Build {
  cards: string[]; relics: string[];
  /** A build that needs an element from outside the hero's own counts only once that element has joined the run. */
  element?: Element;
}
export const BUILDS: Record<string, Build> = {
  vaporize: { cards: ['break-water', 'breaker', 'scald', 'immolate', 'twin-embers', 'pyre-heart'], relics: ['boiling-censer', 'iron-keel'] },
  // Ice and Earth bring more ways to weaken an enemy, and Ice hits a weakened one harder.
  mist: { cards: ['crosswind', 'scything-gale', 'dead-calm', 'howling-dark', 'ebb', 'sea-fog', 'bitter-cold', 'hailfall', 'glacier-slam', 'avalanche', 'brittle', 'sand-veil'], relics: ['fog-lantern', 'broken-oar'] },
  wildfire: { cards: ['kindled-oath', 'ember-rain', 'backdraft', 'stoke', 'wildfire-hymn', 'rising-gale', 'feather-fall'], relics: ['sooty-veil', 'ashen-quill'] },
  resonance: { cards: ['cinder-palm', 'slipstream', 'flood', 'eddy', 'tempest-kata', 'hoarfrost', 'aftershock'], relics: ['worn-psalter', 'saints-knuckle', 'cracked-bell', 'choir-mask'] },
  lightning: { element: 3, cards: ['static-step', 'static-field', 'arc-lash', 'chain-arc', 'thunderhead', 'stormheart', 'undertow'], relics: ['storm-glass', 'mirror-shard'] },
  earth: { element: 5, cards: ['rock-wall', 'cairn', 'landslide', 'rockslide', 'sediment', 'dig-in', 'bedrock'], relics: ['salt-ward', 'wax-seal'] },
};
