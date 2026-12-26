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
    rule: { t: 'chain', name: 'Chain', damage: 1, gain: 'Break', unit: 'link', term: 'Each broken link adds 1 damage to every hit.', text: 'The first of each reaction in a turn breaks a link, Resonance too. Each broken link adds 1 damage to all your hits this fight. Some cards spend links to hit harder.' },
    story: 'Chained and thrown into the sea by their own town.\nWalked back out, still in chains.',
    how: [
      { show: 'react', text: 'Each new reaction in a turn breaks a link.' },
      { show: 'meter', text: 'Each broken link adds 1 damage to your hits.' },
      { show: 'spend', text: 'Some cards spend links to hit harder.' },
      { show: 'finisher', text: 'Break all 6 for a free hit on every enemy.' },
    ],
    // In order, they lead to the truth in docs/LORE.md: what the town said, what the Exile did, and why they were drowned for it.
    memories: [
      'The town said you tried to put out the sun. You did not deny it.',
      'Six people each closed a link of your chain. You had taught two of them to swim.',
      'The smith closed the first link. His hands were shaking.',
      'A child closed the second link because nobody else would. You told her it was all right.',
      'Whoever closed the third link was wearing wedding clothes and would not look at you.',
      'The priest closed the fourth link and asked you to forgive him.',
      'The fifth link was made of gold. You never found out who paid for it.',
      'Someone sang on the pier while they lowered the boat. You knew the song.',
      'You used to bury the drowned. One evening you could not say the rites.',
      'Someone lit the lighthouse every night of your trial.',
      'Each night of the trial was shorter than the one before.',
      'You remember carrying a chain up a long staircase before dark.',
      'They asked for your last words. You asked if the tide was going out.',
      'You climbed those stairs twice. The second time, you came to take the chain off.',
      'You closed the last link yourself.',
      'You did it for someone. You cannot remember who.',
    ],
    finisher: { name: 'Break the Chain', links: 6, damage: 40, text: 'Free once all 6 links are broken. Deals 40 damage to every enemy and ignores armor. Your links and reactions then reset.',
      look: 'haymaker' },
    border: 'iron',
    // Three elements and three reactions that ask for different things: Vaporize hits, Mist protects, Wildfire burns. Haymaker spends what they build.
    deck: ['tidal-fist', 'water-veil', 'water-veil', 'water-veil', 'flame-wave', 'flame-wave', 'haymaker', 'wind-cutter', 'gale-step', 'gale-step'],
    unlocks: [['running-start', 'open-road'], ['shackle-swing', 'tempest-kata'], ['last-link']],
  },
};
export const FIRST_HERO = 'exile';
/** The order in which heroes unlock: win a battle with one, and the end of that run opens the next. The last one also needs a whole run won, with anyone (`needs` in core/meta.ts). Only those in HEROES are in the game. The rest stay a surprise, so nothing on screen may name them. */
export const CAST = ['exile', 'saint', 'penitent', 'widow'];
