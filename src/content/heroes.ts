import type { HeroDef } from '../core/types.ts';

/**
 * The playable characters. To add one:
 *   1. describe it here;
 *   2. give it cards in content/cards.ts, with `hero: '<id>'`. Every element needs a common one it can offer from the first run,
 *      and one of its starting elements needs a rare;
 *   3. a rule that works differently from the ones below needs a new kind of HeroRule, handled in core/combat.ts.
 * tests/heroes.test.ts checks all of this for every hero in the list. Most rules only need `meter`, a number each fight already keeps.
 */
export const HEROES: Record<string, HeroDef> = {
  exile: {
    id: 'exile', name: 'Exile', hp: 54, elements: [0, 1, 4],
    rule: { t: 'momentum', name: 'Momentum', damage: 1, text: 'Each mixed reaction gives 1 Momentum, and every hit deals 1 more damage for each. Some cards spend it all for much more. It is lost when your turn ends.' },
    // Three elements and three reactions that ask for different things: Vaporise hits, Mist protects, Wildfire burns. Haymaker spends what they build.
    deck: ['tidal-fist', 'tidal-fist', 'water-veil', 'water-veil', 'water-veil', 'flame-wave', 'flame-wave', 'haymaker', 'wind-cutter', 'gale-step'],
    unlocks: [['running-start', 'shackle-swing'], ['last-link'], ['open-road']],
  },
};
export const FIRST_HERO = 'exile';
