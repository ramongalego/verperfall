import { describe, expect, test } from 'vitest';
import { affordable, costOf, endTurn, foes, forecast, lowered, playCard, resolve, startCombat, type Combat, type CombatEvent } from '../src/core/combat.ts';
import type { CardInst } from '../src/core/types.ts';
import { CARDS } from '../src/content/cards.ts';
import { FIGHTS } from '../src/content/enemies.ts';
import { SHARED } from '../src/content/unlocks.ts';
import * as R from '../src/core/run.ts';

// Cards that wait for the next turn, grow, hit back, spend every action, or reward a full turn.
let uid = 1;
const card = (id: string): CardInst => ({ uid: uid++, id: id.replace('+', ''), up: id.endsWith('+') });
/** A run fight with a known hand, against an enemy without rules of its own. */
function fight(hand: string[], more: Partial<Combat> = {}, relics: string[] = [], enemy = 'heron-duel'): Combat {
  const s = startCombat({ enemy, hero: 'exile', hp: 50, maxHp: 50, deck: Array.from({ length: 14 }, () => card('rock-wall')), relics, seed: 5 });
  return { ...s, foe: 900, foeMax: 900, mark: null, hand: hand.map(card), left: 9, ...more };
}
const play = (s: Combat, i = 0) => playCard(s, s.hand[i]!.uid).at(-1)!.s;
const out = (s: Combat, i = 0) => resolve(s, s.hand[i]!);
const end = (s: Combat) => endTurn(s).at(-1)!.s;
const answered = (s: Combat) => endTurn(s).map(x => x.e).filter((e): e is Extract<CombatEvent, { t: 'answer' }> => e.t === 'answer');
/** The same fight on a turn where the enemy attacks. */
const attacked = (s: Combat): Combat => { let c = s; for (let t = 0; t < 8 && !(c.atk > 0); t++) c = { ...end(c), hp: 50, hand: s.hand, answer: s.answer }; expect(c.atk).toBeGreaterThan(0); return { ...c, left: 9 }; };

describe('next turn', () => {
  test('Block, cards and actions arrive once, and add up', () => {
    const plain = end(fight([])), s = play(play(play(play(fight(['slack-water', 'slow-thaw', 'slow-thaw+', 'distant-thunder']))))), next = end(s);
    expect(s.soon).toEqual({ block: 15, draw: 2, actions: 1 });
    expect([next.shield - plain.shield, next.hand.length - plain.hand.length, next.left - plain.left]).toEqual([15, 2, 1]);
    expect(next.soon).toEqual({ block: 0, draw: 0, actions: 0 });
    expect(end({ ...next, hp: 50 }).left).toBe(plain.left);
  });
  test('stolen actions and waiting ones both count', () => expect(end(play(fight(['distant-thunder'], { sapped: 1 }))).left).toBe(end(fight([])).left));
});

describe('cards that grow', () => {
  test('each copy grows by itself, for this fight only', () => {
    let s = fight(['feed-the-fire', 'feed-the-fire']);
    const [a, b] = s.hand as [CardInst, CardInst];
    expect(out(s).damage).toBe(12);
    s = { ...play(s), mark: null, meter: 0, hand: [a, b] };
    expect([out(s).damage, out(s, 1).damage]).toEqual([19, 12]);
    s = { ...play(s), mark: null, meter: 0, hand: [a, b] };
    expect(out(s).damage).toBe(26);
    expect(fight([]).grown).toEqual({});
  });
  test('Sediment grows in Block', () => { const s = fight(['sediment+']), again = { ...play(s), mark: null, hand: s.hand }; expect([out(s).block, out(again).block]).toEqual([11, 17]); });
});

describe('hitting back', () => {
  test('an enemy that attacks loses HP once, and only this turn', () => {
    const s = attacked(fight(['ring-of-fire', 'lightning-rod'])), two = play(play(s)), [hit] = answered(two);
    expect([hit!.amount, hit!.blows]).toEqual([22, [{ amount: 10, element: 1 }, { amount: 12, element: 3 }]]);
    expect(end(two).answer).toEqual([]);
    expect(answered(s)).toEqual([]);
  });
  test('it does nothing to an enemy that is frozen', () => expect(answered(play({ ...attacked(fight(['ring-of-fire'])), frozen: true }))).toEqual([]));
  test('it can win the fight, but only after the blow has landed', () => {
    const s = { ...play(attacked(fight(['ring-of-fire']))), foe: 5, burn: 0, magma: 0, shield: 0 }, steps = endTurn(s);
    expect(steps.map(x => x.e.t)).toEqual(['attack', 'answer', 'win']);
    expect(steps.at(-1)!.s).toMatchObject({ over: 'win', hp: 50 - s.atk });
    expect(endTurn({ ...s, hp: 1 }).at(-1)!.e.t).toBe('loss');
  });
  test('the forecast knows when a partner will grieve', () => {
    let checked = 0;
    for (const { id } of Object.values(FIGHTS).filter(f => f.enemies.length > 1)) for (const low of [0, 1]) for (let t = 0, s = fight(['ring-of-fire'], {}, [], id); t < 6; t++) {
      const set = foes(s), c: Combat = { ...s, hp: 999, maxHp: 999, left: 9, hand: [card('ring-of-fire')], ...(s.slot === low ? { foe: 6 } : { other: { ...s.other!, foe: 6 } }) }, a = play(c), next = endTurn(a);
      expect(set.length).toBe(2);
      if (!a.over) { const said = [forecast(c, out(c)).lost, forecast(a).lost]; expect(said, `${id} turn ${s.turn}`).toEqual([a.hp - next.at(-1)!.s.hp, a.hp - next.at(-1)!.s.hp]); checked++; }
      s = end({ ...s, hp: 999, foe: 900, other: { ...s.other!, foe: 900 } });
      if (!s.other) break;
    }
    expect(checked).toBeGreaterThan(40);
  });
});

describe('Burn It All', () => {
  test('takes every action and hits once for each', () => {
    for (const left of [1, 2, 4, 5]) { const s = fight(['burn-it-all'], { left }), r = out(s); expect([costOf(s, s.hand[0]!), r.damage, r.blows.length, play(s).left]).toEqual([left, 18 * left, left, 0]); }
  });
  test('needs an action, and counts as what it takes', () => {
    const s = fight(['burn-it-all'], { left: 0 });
    expect(affordable(s, s.hand[0]!)).toBe(false);
    expect([1, 2].map(left => out(fight(['burn-it-all'], { left }, ['iron-keel'])).damage)).toEqual([18, 2 * 25]);
  });
  test('Vaporize doubles all of it', () => expect(out(fight(['burn-it-all'], { left: 4, mark: 0 })).damage).toBe(2 * 72));
});

describe('a full turn', () => {
  test('Headlong counts the cards before it', () => { let s = fight(['rock-wall', 'rock-wall', 'headlong', 'headlong+']); s = { ...play(play(s)), mark: null, meter: 0 }; expect([out(s).damage, out(s, 1).damage]).toEqual([6 + 10, 8 + 14]); });
  test('Skyfall lands once more for each reaction before it', () => expect([0, 1, 4].map(reactions => out(fight(['skyfall'], { reactions })).blows.length)).toEqual([1, 2, 5]));
  test('Absolution brings spent reactions back', () => {
    const s = fight(['absolution', 'flame-wave'], { fresh: ['01', '01', '02'], mark: 0 }), after = { ...play({ ...s, mark: null }), mark: 0 as const, meter: 0 };
    expect([out(s, 1).damage, after.fresh, out(after).damage]).toEqual([10, [], 20]);
  });
});

describe('weakened and marked enemies', () => {
  test('Dead Calm doubles what was taken off before it, not what its own reaction takes', () => {
    const s = attacked(fight(['bitter-cold', 'dead-calm'])), big = { ...s, atk: s.atk + 60, might: s.might + 60 }, a = play(big);
    expect([lowered(a), lowered(play({ ...a, mark: null })), lowered(play(big, 1))]).toEqual([5, 10, 0]);
    // Blizzard halves the attack, and that is all.
    const cold = { ...big, mark: 2 as const };
    expect(play(cold, 1).atk).toBe(Math.floor(big.atk / 2));
  });
  test('Brittle adds to every hit on a weakened or frozen enemy', () => {
    const powers: Combat['powers'] = ['brittle'], s = attacked(fight(['forked-bolt'], { powers })), weak = play({ ...s, hand: [card('bitter-cold'), ...s.hand] });
    expect([out(s).damage, out({ ...s, frozen: true }).damage, out({ ...weak, mark: null, meter: 0 }).damage]).toEqual([12, 24, 24]);
  });
  test('Eddy, Hoarfrost and Aftershock reward a repeat', () => {
    expect([null, 0].map(mark => out(fight(['eddy'], { mark: mark as 0 | null })).draw)).toEqual([0, 2]);
    expect([null, 2].map(mark => out(fight(['hoarfrost'], { mark: mark as 2 | null })).block)).toEqual([4, 12]);
    expect([null, 5].map(mark => out(fight(['aftershock'], { mark: mark as 5 | null })).damage)).toEqual([10, 22 + 5]);
  });
  test('Passing Gust reacts and leaves the old mark', () => expect(play(fight(['passing-gust'], { mark: 1 })).mark).toBe(1));
});

describe('Dig In and Last Rites', () => {
  test('Dig In doubles the Block already there', () => expect(['dig-in', 'dig-in+'].map(id => play(fight([id], { shield: 13 })).shield)).toEqual([26, 32]));
  test('Last Rites raises max HP for the run, on a kill only', () => {
    expect(play(fight(['last-rites'])).maxHp).toBe(50);
    const won = playCard(fight(['last-rites'], { foe: 3, hp: 20 }), uid - 1);
    expect(won.at(-1)!.s).toMatchObject({ over: 'win', maxHp: 52, hp: 22 });
    const before = fight(['last-rites+'], { foe: 3, hp: 20 }), run = { ...R.newRun('k', 4), hp: 20, maxHp: 50, screen: { k: 'combat' as const, combat: before } }, steps = playCard(before, before.hand[0]!.uid);
    expect(R.setCombat(run, steps.at(-1)!.s, steps)).toMatchObject({ hp: 23, maxHp: 53 });
  });
  test('one of two counts as a kill', () => { const s = fight(['last-rites'], {}, [], 'page-and-harpooner'); expect(play({ ...s, foe: 1 })).toMatchObject({ over: null, maxHp: 52 }); });
});

describe('what is offered', () => {
  const NEW = ['slack-water', 'scald', 'eddy', 'absolution', 'feed-the-fire', 'ring-of-fire', 'stoke', 'burn-it-all', 'slow-thaw', 'bitter-cold', 'hoarfrost', 'brittle', 'forked-bolt', 'distant-thunder', 'lightning-rod', 'skyfall', 'passing-gust', 'dead-calm', 'headlong', 'flurry', 'dig-in', 'sediment', 'aftershock', 'last-rites'];
  test('four new cards per element: the rare ones wait for pearls, the rest are open', () => {
    const rare = NEW.filter(id => CARDS[id]!.rarity === 'rare'), locked = SHARED.flatMap(l => l.cards ?? []);
    expect([0, 1, 2, 3, 4, 5].map(e => NEW.filter(id => CARDS[id]!.element === e).length)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(NEW.filter(id => locked.includes(id)).sort()).toEqual(rare.sort());
    expect(NEW.filter(id => CARDS[id]!.hero)).toEqual(['flurry']);
  });
  test('a card stays away for two choices after it was offered', () => {
    let run = R.newRun('offers', 9);
    const seen: string[][] = [];
    for (let i = 0; i < 30; i++) {
      const combat = { ...startCombat({ enemy: 'heron-duel', hero: 'exile', hp: 50, maxHp: 50, deck: run.deck, relics: [], seed: i }), over: 'win' as const };
      run = R.finishCombat({ ...run, screen: { k: 'combat', combat } });
      const now = run.screen.k === 'reward' ? run.screen.cards.map(c => c.id) : [];
      expect(new Set(now).size).toBe(R.CHOICES);
      expect(now.filter(id => seen.slice(0, 2).flat().includes(id)), `choice ${i}`).toEqual([]);
      seen.unshift(now);
    }
  });
  test('runs and fights saved before these cards carry on', () => {
    const run = R.travel({ ...R.newRun('m', 3), screen: { k: 'map' } }, 0, R.newRun('m', 3).map[0]![0]!.col), save = JSON.parse(JSON.stringify(run));
    for (const key of ['soon', 'answer', 'grown']) delete save.screen.combat[key];
    delete save.offered;
    expect(R.parseRun(JSON.stringify(save))).toEqual(run);
  });
});
