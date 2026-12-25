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
    story: 'They put the Exile in chains and gave them to the sea. The sea has given them back, and the chains came too.',
    memories: [
      'You remember the smith who closed the first link. His hands shook. Yours did not.',
      'Six people each closed a link. You had taught two of them to swim.',
      'Someone on the pier sang while the boat was lowered. You knew all the words.',
      'A child closed the second link, because nobody else would. You told her it was all right.',
      'You try to remember what you did. The sea has kept that part.',
      'They asked for your last words. You asked whether the tide was going out.',
      'The priest closed the fourth link, and begged your pardon in a language he thought you did not speak.',
      'Someone lit the lighthouse on every night of your trial. Nobody ever said who.',
      'The fifth link was gold. You never found out who paid for it.',
      'You closed the last link yourself. It seemed quicker.',
    ],
    finisher: { meter: 'Chain', name: 'Break the Chain', links: 6, damage: 20, perMeter: 5, text: 'Each mixed reaction breaks a link, but not the same one twice in a row, nor a resting one. Break all six for a free blow to every enemy: 20, plus 5 per Momentum, through armour. It wakes resting reactions.',
      brief: 'Mixed reactions also break the links of your chain. Break all six for a free blow against every enemy.', look: 'haymaker' },
    // Three elements and three reactions that ask for different things: Vaporise hits, Mist protects, Wildfire burns. Haymaker spends what they build.
    deck: ['tidal-fist', 'water-veil', 'water-veil', 'water-veil', 'flame-wave', 'flame-wave', 'haymaker', 'wind-cutter', 'gale-step', 'gale-step'],
    unlocks: [['running-start', 'shackle-swing'], ['last-link'], ['open-road']],
  },
};
export const FIRST_HERO = 'exile';
