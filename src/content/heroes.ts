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
    rule: { t: 'chain', name: 'Chain', damage: 1, gain: 'Break', unit: 'link', brief: 'Each different mix in a turn breaks a link: +1 to all hits', text: 'Each different mix of elements in a turn breaks a link. The same mix again breaks none. Every broken link adds 1 to all your hits until the fight ends. Some cards spend them on one big hit.' },
    story: 'Chained and thrown into the sea by their own town.\nWalked back out, still in chains.',
    how: [
      { show: 'react', text: 'Each different mix in a turn breaks a link.' },
      { show: 'meter', text: 'Each broken link adds 1 to all your hits.' },
      { show: 'spend', text: 'Some cards spend links to hit harder.' },
      { show: 'finisher', text: 'Break all six to hit every enemy, for free.' },
    ],
    // In order, they lead to the truth in docs/LORE.md: what the town said, what the Exile did, and why they were drowned for it.
    memories: [
      'They said you had tried to put out the sun. You did not tell them they were wrong.',
      'Six people each closed a link. You had taught two of them to swim.',
      'You remember the smith who closed the first link. His hands shook. Yours did not.',
      'A child closed the second link, because nobody else would. You told her it was all right.',
      'Whoever closed the third link was still dressed for a wedding, and did not look at you.',
      'The priest closed the fourth link, and begged your pardon in a language he thought you did not speak.',
      'The fifth link was gold. You never found out who paid for it, or why they chose the softest thing there is.',
      'Someone on the pier sang while the boat was lowered. You knew all the words.',
      'Burying the drowned was your work. You had said the words for half the town, and one evening you could not say them.',
      'Someone lit the lighthouse on every night of your trial. Nobody ever said who.',
      'The nights of the trial grew shorter. The last one was over before the candle was.',
      'You remember a great many stairs, and carrying a chain up them. You were in a hurry. The light was going.',
      'They asked for your last words. You asked whether the tide was going out.',
      'You climbed those stairs twice. The second time, you had come to take it off.',
      'You closed the last link yourself. It seemed quicker.',
      'You try to remember who it was for. The sea has kept that part.',
    ],
    finisher: { name: 'Break the Chain', links: 6, damage: 40, text: 'With all six links broken: a free blow of 40 to every enemy, through armour. Then the chain is whole and every mix is new.',
      brief: 'Break all six for a free blow', look: 'haymaker' },
    // Three elements and three reactions that ask for different things: Vaporise hits, Mist protects, Wildfire burns. Haymaker spends what they build.
    deck: ['tidal-fist', 'water-veil', 'water-veil', 'water-veil', 'flame-wave', 'flame-wave', 'haymaker', 'wind-cutter', 'gale-step', 'gale-step'],
    unlocks: [['running-start', 'shackle-swing'], ['last-link', 'open-road']],
  },
};
export const FIRST_HERO = 'exile';
/** The order in which heroes unlock: finishing a run with one opens the next. Only those in HEROES are in the game. The rest stay a surprise, so nothing on screen may name them. */
export const CAST = ['exile', 'saint', 'penitent', 'widow'];
