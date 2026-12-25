import { describe, expect, test } from 'vitest';
import { CARD_LIST, CARDS, stats } from '../src/content/cards.ts';
import { ALL } from '../src/content/elements.ts';
import { FIGHTS } from '../src/content/enemies.ts';
import { HEROES } from '../src/content/heroes.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { affordable, aim, endTurn, forecast, playCard, resolve, startCombat, type Combat } from '../src/core/combat.ts';
import { bank, newMeta, opened, parseMeta, rank } from '../src/core/meta.ts';
import * as R from '../src/core/run.ts';
import type { CardInst } from '../src/core/types.ts';
import { playRun } from '../tools/bots.ts';

const FULL = Object.fromEntries(UPGRADES.map(u => [u.id, u.levels.length]));
let uid = 5000;
const card = (id: string, up = false): CardInst => ({ uid: uid++, id, up });
function fight(hand: string[], more: Partial<Combat> = {}, hero: string | null = 'exile', enemy = 'heron-duel'): Combat {
  const s = startCombat({ enemy, hero: hero ?? undefined, hp: 50, maxHp: 55, deck: Array.from({ length: 12 }, () => card('rock-wall')), relics: [], seed: 5 });
  return { ...s, hand: hand.map(id => card(id)), left: 9, ...more };
}
const play = (s: Combat, i = 0) => playCard(s, s.hand[i]!.uid).at(-1)!.s;
const end = (s: Combat) => endTurn(s).at(-1)!.s;
const hurt = (s: Combat, i = 0) => resolve(s, s.hand[i]!).hurt;

describe.each(Object.values(HEROES))('every hero: $name', h => {
  const own = CARD_LIST.filter(c => c.hero === h.id), locked = h.unlocks.flat();
  test('has a deck and unlocks made of real cards it may use', () => {
    for (const id of [...h.deck, ...locked]) { expect(CARDS[id], id).toBeDefined(); expect([undefined, h.id]).toContain(CARDS[id]!.hero); }
    for (const id of h.deck) expect(h.elements, id).toContain(CARDS[id]!.element);
    for (const id of locked) expect(CARDS[id]!.hero, id).toBe(h.id);
    expect(h.deck.some(id => CARDS[id]!.hero === h.id)).toBe(true);
  });
  test('has a common card of its own in every element from the first run, and a rare in its starting ones', () => {
    for (const e of ALL) expect(own.some(c => c.element === e && c.rarity === 'common' && !locked.includes(c.id)), `element ${e}`).toBe(true);
    expect(own.some(c => c.rarity === 'rare' && h.elements.includes(c.element) && !locked.includes(c.id))).toBe(true);
  });
  test('is always offered one of its own cards, never another hero\'s or a locked one', () => {
    for (let i = 0; i < 10; i++) for (const n of [0, h.unlocks.length]) playRun(`h${i}`, 'greedy', undefined, r => {
      const cards = r.screen.k === 'reward' ? r.screen.cards : r.screen.k === 'shop' && r.screen.cards.length === R.CHOICES ? r.screen.cards.map(c => c.card) : null;
      if (cards) expect(cards.some(c => CARDS[c.id]!.hero === h.id)).toBe(true);
      for (const c of r.deck) { expect([undefined, h.id]).toContain(CARDS[c.id]!.hero); if (!n) expect(locked).not.toContain(c.id); }
    }, i % 2 ? FULL : {}, h.id, n);
  });
  test('the damage forecast stays exact with its rule', () => {
    for (const enemy of Object.keys(FIGHTS)) for (let seed = 0; seed < 10; seed++) {
      let s = startCombat({ enemy, hero: h.id, hp: 400, maxHp: 400, deck: [...own, ...CARD_LIST.filter(c => !c.hero)].map(c => card(c.id)), relics: [], seed });
      for (let i = 0; !s.over && i < 60; i++) {
        if (s.other && (seed + i) % 3 === 0) s = aim(s, s.other.slot);
        const open = s.hand.filter(c => affordable(s, c)), c = open[(seed + i) % Math.max(1, open.length)];
        if (c && (seed * 7 + i * 13) % 5) { const said = forecast(s, resolve(s, c)); s = playCard(s, c.uid).at(-1)!.s; if (!s.over) expect(forecast(s).lost).toBe(said.lost); }
        else { const said = Math.min(s.hp, forecast(s).lost), next = end(s); expect(s.hp - next.hp).toBe(said); s = next; }
      }
    }
  });
});

describe('Exile: Momentum', () => {
  test('mixed reactions build it, plain cards and Resonance do not, and it raises later hits', () => {
    let s = fight(['tidal-fist', 'sky-talon', 'sky-talon', 'tidal-fist']);
    s = play(s); expect(s.meter).toBe(0);
    s = play(s); expect(s.meter).toBe(1);
    expect(hurt(s) - hurt({ ...s, meter: 0 })).toBe(1);
    s = play(s); expect(s.meter).toBe(1);
  });
  test('it raises hits, not cards without damage, and Vaporise doubles it', () => {
    expect(resolve(fight(['feather-fall'], { meter: 4 }), card('feather-fall')).damage).toBe(0);
    expect(hurt(fight(['tidal-fist'], { meter: 3, mark: 1 }))).toBe((6 + 3) * 2);
  });
  test('it ends with the turn, unless Open Road keeps four', () => {
    expect(end(fight([], { meter: 5 })).meter).toBe(0);
    expect(play(fight(['open-road'], { meter: 1 })).meter).toBe(3);
    expect(end(play(fight(['open-road'], { meter: 5 }))).meter).toBe(4);
    expect(end(fight([], { meter: 2, powers: ['road'] })).meter).toBe(2);
  });
  test('Haymaker spends all of it, then keeps what its own reaction gives', () => {
    const s = fight(['haymaker'], { meter: 3 });
    expect([hurt(s), play(s).meter]).toEqual([hurt(fight(['haymaker'])) + 3 * (1 + stats({ id: 'haymaker', up: false }).spend!.damage!), 0]);
    expect(play({ ...s, mark: 3 }).meter).toBe(1);
  });
  test('Cold Shackles turns it into Block, once even against two', () => {
    const c = stats({ id: 'cold-shackles', up: false }), s = play(fight(['cold-shackles'], { meter: 2 }));
    expect([s.shield, s.meter]).toEqual([c.block + 2 * c.spend!.block!, 0]);
  });
  test('cards that give it do so once, and each reaction of a sweep adds one', () => {
    expect(play(fight(['loose-chain'])).meter).toBe(2);
    expect(play(fight(['running-start'])).meter).toBe(2);
    expect(play(fight(['running-start'], { played: [1] })).meter).toBe(0);
    expect(play(fight(['break-water'], { mark: 1 })).meter).toBe(3);
    const s = fight(['shackle-swing'], { mark: 0 }, 'exile', 'page-and-harpooner');
    expect(play({ ...s, mark: null }).meter).toBe(1);
    expect(play({ ...s, other: { ...s.other!, mark: 1 } }).meter).toBe(3);
  });
  test('the practice duel and heroes without it are untouched', () => {
    const s = fight(['tidal-fist'], { mark: 1 }, null);
    expect([s.hero, play(s).meter, hurt({ ...s, meter: 5 })]).toEqual([null, 0, 12]);
  });
});

describe('unlocks', () => {
  const over = (fights: number, won = false) => { const r = R.newRun('u', 1); return { ...r, tally: { ...r.tally, fights }, screen: { k: 'end' as const, won } }; };
  test('finished runs open the next set, won or lost, and quitting at once does not', () => {
    let m = bank(newMeta(), over(1));
    expect([m.runs, rank(m, 'exile'), opened(m, over(1))]).toEqual([1, 0, []]);
    for (const set of HEROES.exile!.unlocks) { m = bank(m, over(5)); expect(opened(m, over(5))).toEqual(set); }
    expect(rank(m, 'exile')).toBe(3);
    m = bank(m, over(5, true));
    expect([rank(m, 'exile'), opened(m, over(5))]).toEqual([3, []]);
    expect(parseMeta(JSON.stringify(m))).toEqual(m);
  });
  test('progress and runs from before there were heroes become the Exile\'s', () => {
    const { played, ...old } = { ...newMeta(), runs: 2, pearls: 7 };
    expect(parseMeta(JSON.stringify(old))).toMatchObject({ runs: 2, pearls: 7, played: { exile: 2 } });
    const run = R.travel({ ...R.newRun('m', 3), screen: { k: 'map' } }, 0, R.newRun('m', 3).map[0]![0]!.col), save = JSON.parse(JSON.stringify(run));
    save.v = 3; delete save.hero; delete save.rank; delete save.screen.combat.hero; delete save.screen.combat.meter;
    expect(R.parseRun(JSON.stringify(save))).toEqual(run);
  });
  test('a run from an unknown hero is refused', () => expect(R.parseRun(JSON.stringify({ ...R.newRun('x', 1), hero: 'nobody' }))).toBeNull());
});
