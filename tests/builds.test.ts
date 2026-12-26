import { describe, expect, test } from 'vitest';
import { endTurn, foes, lowered, playCard, quiet, reactionText, resolve, startCombat, type Combat } from '../src/core/combat.ts';
import type { CardInst } from '../src/core/types.ts';
import { BUILDS } from '../src/content/builds.ts';
import { CARD_LIST, CARDS } from '../src/content/cards.ts';
import { ENEMIES, FIGHTS } from '../src/content/enemies.ts';
import { RELICS } from '../src/content/relics.ts';
import { EVERYTHING, NOTHING } from '../src/content/unlocks.ts';
import { CHESTS } from '../src/core/map.ts';
import * as R from '../src/core/run.ts';

// The Exile's four builds, and one for each element that can join: Ice, Lightning and Earth.
let uid = 1;
const card = (id: string): CardInst => ({ uid: uid++, id: id.replace('+', ''), up: id.endsWith('+') });
/** A run fight with a known hand. The practice enemy has no rules of its own, which keeps the numbers plain. */
function fight(hand: string[], more: Partial<Combat> = {}, relics: string[] = [], enemy = 'heron-duel'): Combat {
  const s = startCombat({ enemy, hero: 'exile', hp: 50, maxHp: 50, deck: Array.from({ length: 14 }, () => card('rock-wall')), relics, seed: 5 });
  return { ...s, foe: 900, foeMax: 900, mark: null, hand: hand.map(card), left: 9, ...more };
}
const play = (s: Combat, i = 0) => playCard(s, s.hand[i]!.uid).at(-1)!.s;
const out = (s: Combat, i = 0) => resolve(s, s.hand[i]!);
const end = (s: Combat) => endTurn(s).at(-1)!.s;

describe('Vaporize', () => {
  test('Immolate triples with Vaporize, and quadruples once upgraded', () => {
    expect(['immolate', 'immolate+'].map(id => out(fight([id], { mark: 0 })).damage)).toEqual([36 * 3, 36 * 4]);
    expect(out(fight(['immolate'])).damage).toBe(36);
    // Half strength is half of what it adds.
    const half = out(fight(['immolate'], { mark: 0, fresh: ['01'] }));
    expect([half.damage, half.text]).toEqual([36 * 2, '+100% damage.']);
  });
  test('Boiling Censer adds one step to Vaporize and takes a card from every hand', () => {
    const relics = ['boiling-censer'];
    expect(['flame-wave', 'immolate'].map(id => out(fight([id], { mark: 0 }, relics)).damage)).toEqual([30, 36 * 4]);
    expect(out(fight(['flame-wave'], { mark: 0 }, relics)).text).toBe('×3 damage.');
    const s = startCombat({ enemy: 'heron-duel', hero: 'exile', hp: 50, maxHp: 50, deck: Array.from({ length: 14 }, () => card('rock-wall')), relics, seed: 1 });
    expect([s.hand.length, end(s).hand.length]).toEqual([5, 5]);
  });
  test('Break Water waits for the next Fire card, adds up, and is gone after the turn', () => {
    let s = play(fight(['break-water', 'break-water', 'water-veil', 'flame-wave', 'flame-wave']));
    expect(s.primed).toBe(12);
    s = play(s);
    expect(s.primed).toBe(24);
    expect(play(s).primed).toBe(24);
    // The second Break Water was Resonance, which broke a link: 1 more damage.
    expect([s.meter, out(s, 1).damage]).toEqual([1, (10 + 24 + 1) * 2]);
    expect(play(s, 1).primed).toBe(0);
    expect(end(s).primed).toBe(0);
    // A Fire power is no hit, so it leaves the bonus for one.
    expect(play(fight(['pyre-heart'], { primed: 12, mark: 1 })).primed).toBe(12);
  });
  test('every blow of Twin Embers gets the bonuses, and the screen is told of each', () => {
    const s = fight(['twin-embers', 'twin-embers+'], { meter: 3, primed: 12, powers: ['pyre'] });
    expect(out(s).damage).toBe(2 * (17 + 3 + 12 + 10));
    expect(out(s, 1).damage).toBe(3 * (17 + 3 + 12 + 10));
    expect(out(s, 1).blows.map(b => b.amount)).toEqual([42, 42, 42]);
  });
});

describe('Mist', () => {
  test('cards that ask for a lowered attack notice it, and an untouched one never counts', () => {
    const s = fight(['crosswind', 'ebb', 'scything-gale', 'scything-gale+']), after = play(s);
    expect([out(s, 1).draw, out(s, 2).damage]).toEqual([0, 8]);
    expect(lowered(after)).toBe(6);
    // The Wind mark repeats under Scything Gale: +5.
    expect([out(after).draw, out(after, 1).damage, out(after, 2).damage]).toEqual([2, 8 + 1 + 5 + 6 - 1, 8 + 5 + 12]);
  });
  test('no enemy ever starts a turn with its attack lowered by itself', () => {
    for (const { id } of Object.values(FIGHTS)) {
      let s = startCombat({ enemy: id, hero: 'exile', hp: 9999, maxHp: 9999, deck: [], relics: [], seed: 9 });
      for (let t = 0; t < 10 && !s.over; t++) { for (const f of foes(s)) expect(lowered(s, f), `${id} on turn ${s.turn}`).toBe(0); s = end(s); }
    }
  });
  test('Howling Dark hurts for what was really taken, also when that waits for the next attack', () => {
    const s = fight(['crosswind'], { powers: ['howl'] }), r = out(s);
    expect([r.damage, r.blows]).toEqual([14, [{ amount: 8, element: 4 }, { amount: 6, element: 4 }]]);
    expect(out({ ...s, atk: 2 }).damage).toBe(8 + 2);
    const calm = Object.values(FIGHTS).filter(f => f.act === 0 && f.enemies.length === 1).map(f => { let c = fight(['crosswind'], { powers: ['howl'] }, [], f.id); c = { ...c, armour: 0 }; for (let t = 0; t < 4 && !quiet(c); t++) c = { ...end({ ...c, hp: 999 }), hand: c.hand, left: 9, mark: null, armour: 0 }; return c; }).filter(c => quiet(c) && !ENEMIES[c.enemy]!.traits.some(t => ['shell', 'veil', 'resist', 'weak', 'shift'].includes(t.t)));
    expect(calm.length).toBeGreaterThan(1);
    for (const c of calm) { expect(out(c).damage, c.enemy).toBe(8 + 6); expect(lowered(play(c)), c.enemy).toBe(6); }
  });
  test('Fog Lantern helps Mist and says so', () => {
    const s = fight(['tidal-fist'], { mark: 4 }, ['fog-lantern']);
    expect([s.atk - out(s).atk, out(s).text]).toEqual([10, 'Lower its attack by 10.']);
    expect([s.atk - out({ ...s, fresh: ['04'] }).atk, reactionText(s, '04', true)]).toEqual([5, 'Lower its attack by 5.']);
  });
});

describe('Wildfire', () => {
  test('Rising Gale multiplies Burn, its own reaction included', () => {
    expect(['rising-gale', 'rising-gale+'].map(id => out(fight([id], { burn: 3 })).burn)).toEqual([6, 9]);
    expect(out(fight(['rising-gale'], { mark: 1 })).burn).toBe(4);
    expect(out(fight(['rising-gale'])).burn).toBe(0);
  });
  test('Backdraft deals all Burn at once', () => {
    const r = out(fight(['backdraft'], { burn: 6 })), up = out(fight(['backdraft+'], { burn: 6 }, ['ashen-quill']));
    expect([r.damage, r.burn, r.blows.map(b => b.amount)]).toEqual([10 + 36, 0, [10, 36]]);
    expect([up.damage, up.burn]).toEqual([10 + 60, 2]);
    // Vaporize multiplies the card, not the Burn.
    expect(out(fight(['backdraft'], { burn: 6, mark: 0 })).damage).toBe(20 + 36);
  });
  test('Feather Fall guards better against a burning enemy', () => expect([0, 1].map(burn => out(fight(['feather-fall'], { burn })).block)).toEqual([8, 16]));
  test('Wildfire Hymn answers reactions, not Resonance, and only on a burning enemy', () => {
    const powers: Combat['powers'] = ['hymn'], hit = (more: Partial<Combat>) => out(fight(['tidal-fist'], { powers, ...more })).damage;
    expect([hit({ mark: 4, burn: 1 }), hit({ mark: 4 }), hit({ mark: 0, burn: 1 }), hit({ mark: null, burn: 1 })]).toEqual([6 + 6, 6, 11, 6]);
  });
  test('Sooty Veil weakens every attack of a burning enemy once', () => {
    const relics = ['sooty-veil'], s = fight(['ember-rain', 'ember-rain'], {}, relics), a = play(s);
    expect([s.atk - a.atk, a.atk - play(a).atk]).toEqual([5, 0]);
    const bare = end({ ...a, burn: 0, hp: 50 }), next = end(a);
    expect([next.burn, bare.atk - next.atk]).toEqual([1, 5]);
  });
});

describe('Resonance', () => {
  test('Tempest Kata gives one action a turn, on whichever enemy repeats first', () => {
    const powers: Combat['powers'] = ['kata'], s = fight(['tidal-fist', 'tidal-fist', 'tidal-fist'], { powers, mark: 0 }), a = play(s);
    expect([a.left, play(a).left]).toEqual([9, 8]);
    const pair = fight(['flood', 'flood'], { powers }, [], 'page-and-harpooner'), far = play({ ...pair, other: { ...pair.other!, foe: 900, mark: 0 } });
    expect([far.left, far.resonances, play(far).left]).toEqual([9, 1, 8]);
  });
  test('Worn Psalter grows within a turn', () => {
    let s = fight(['tidal-fist', 'tidal-fist', 'tidal-fist'], { mark: 0 }, ['worn-psalter']);
    const hits = [0, 1, 2].map(() => { const r = out(s); s = play(s); return r.damage; });
    // The first one breaks a link, which adds 1 to the rest.
    expect(hits).toEqual([6 + 10, 6 + 15 + 1, 6 + 20 + 1]);
    expect(s.resonances).toBe(3);
    expect(end(s).resonances).toBe(0);
  });
  test('Slipstream and Flood guard when they repeat', () => {
    expect([null, 4].map(mark => out(fight(['slipstream'], { mark: mark as 4 | null })).block)).toEqual([0, 10]);
    expect([null, 0].map(mark => out(fight(['flood'], { mark: mark as 0 | null })).block)).toEqual([0, 9]);
  });
});

describe('Ice, Lightning and Earth', () => {
  test('Ice hits harder when the attack was lowered, and when the enemy is frozen', () => {
    for (const [id, plain, more] of [['hailfall', 7, 8], ['hailfall+', 10, 11], ['glacier-slam', 22, 16], ['avalanche', 28, 14]] as const) {
      const s = fight([id]);
      expect(out(s).damage, id).toBe(plain);
      expect(out({ ...s, frozen: true }).damage, `${id}, frozen`).toBe(plain + more);
      expect(out({ ...s, atk: s.atk - 1 }).damage, `${id}, lowered`).toBe(plain + more);
    }
    // For real: Water, then Ice freezes it, and the next Ice card finds it frozen.
    const s = play(play(fight(['tidal-fist', 'ice-guard', 'hailfall'])));
    expect([s.frozen, out(s).damage >= 15]).toEqual([true, true]);
  });
  test('Lightning counts the reactions before it this turn', () => {
    expect([0, 1, 3].map(reactions => out(fight(['thunderhead'], { reactions })).damage)).toEqual([18, 28, 48]);
    expect([0, 1, 3].map(reactions => out(fight(['chain-arc'], { reactions })).damage)).toEqual([6, 9, 15]);
  });
  test('Earth turns Block into damage and keeps the Block', () => {
    const s = fight(['landslide'], { shield: 30 }), n = play(s);
    expect([out(s).damage, n.shield]).toEqual([34, 34]);
    expect([out(fight(['stone-fist'])).block, out(fight(['stone-fist'], { mark: 0 })).block]).toEqual([5, 5 + 6 + 8]);
  });
});

test('the blows of a card always add up to what the enemy loses', () => {
  const powers: Combat['powers'] = ['howl', 'hymn', 'pyre'];
  for (const { id: enemy } of Object.values(FIGHTS)) for (const c of CARD_LIST) for (const mark of [null, 0, 1, 4] as const) {
    const s = fight([c.id], { powers, mark, burn: 3, armour: 7 }, ['sooty-veil'], enemy), r = out(s);
    for (const x of [r, ...(r.side?.hit ? [r.side] : [])]) expect(x.blows.reduce((n, b) => n + b.amount, 0), `${c.id} on ${enemy}`).toBe(x.hurt);
  }
});

test('a fight saved before the builds goes on', () => {
  const run = R.newRun('old', 4), { primed: _, ...combat } = fight(['break-water', 'flame-wave']), back = R.parseRun(JSON.stringify({ ...run, screen: { k: 'combat', combat } }))!;
  expect(back.screen.k === 'combat' && play(back.screen.combat).primed).toBe(12);
});

describe('runs help a build along', () => {
  const lists = Object.values(BUILDS), of = (id: string) => BUILDS[id]!;
  /** A run at a card choice, with these cards and relics besides the starting deck. */
  const at = (seed: number, cards: string[], relics: string[] = [], offered: string[][] = [['gale-step', 'foxfire', 'wind-cutter', 'riptide']], more: Partial<R.Run> = {}): R.Run => {
    const r = R.newRun('lean', seed);
    return { ...r, deck: [...r.deck, ...cards.map(card)], relics, offered, rerolls: 1, screen: { k: 'reward', healed: 0, gold: 0, boss: false, fresh: [], cards: [card('gale-step')], relics: [] }, ...more };
  };
  const next = (r: R.Run) => { const s = R.reroll(r).screen; if (s.k !== 'reward') throw new Error('no choice'); return s.cards.map(c => c.id); };
  test('the lists hold real cards and relics, and no relic serves two builds', () => {
    for (const b of lists) { b.cards.forEach(id => expect(CARDS[id], id).toBeDefined()); b.relics.forEach(id => expect(RELICS[id]?.boss, id).toBeUndefined()); expect(b.relics.length).toBeGreaterThan(1); b.relics.forEach(id => expect(RELICS[id], id).toBeDefined()); }
    const relics = lists.flatMap(b => b.relics); expect(new Set(relics).size).toBe(relics.length);
  });
  test('two cards or relics begin a build, and the one with most of them counts', () => {
    expect(R.leaning(at(1, ['scald']))).toEqual([]);
    expect(R.leaning(at(1, ['scald', 'scald']))).toEqual([of('vaporize')]);
    expect(R.leaning(at(1, ['ember-rain'], ['ashen-quill']))).toEqual([of('wildfire')]);
    expect(R.leaning(at(1, ['scald', 'break-water', 'eddy', 'flood', 'flood']))).toEqual([of('resonance')]);
    expect(R.leaning(at(1, ['scald', 'break-water', 'eddy', 'flood']))).toEqual([of('vaporize'), of('resonance')]);
    // A guest's build waits for its element.
    const r = at(1, ['undertow', 'undertow']), others = r.elements.filter(e => e !== 3 && e > 1 && e !== 4);
    expect(R.leaning({ ...r, elements: [0, 1, 4, ...others, 3] })).toEqual([]);
    expect(R.leaning({ ...r, elements: [0, 1, 4, 3, ...others], path: r.map.slice(0, 3).map((row, i) => ({ row: i, col: row[0]!.col })) })).toEqual([of('lightning')]);
  });
  test('a choice with nothing for the build is always followed by one that has it', () => {
    for (const id of ['vaporize', 'mist', 'wildfire', 'resonance']) {
      const b = of(id), start = b.cards.filter(c => CARDS[c]!.element !== 2 && CARDS[c]!.element !== 5 && CARDS[c]!.rarity === 'common').slice(0, 2);
      for (let seed = 0; seed < 150; seed++) {
        const got = next(at(seed, start));
        expect(new Set(got).size, id).toBe(4);
        expect(got.some(c => b.cards.includes(c)), `${id}, seed ${seed}`).toBe(true);
        expect(got.some(c => CARDS[c]!.hero), 'a card of the hero').toBe(true);
      }
    }
  });
  test('chance decides otherwise: without a build, after a choice that had a card for it, and on the first choice', () => {
    const share = (cards: string[], offered?: string[][]) => { let n = 0; for (let seed = 0; seed < 300; seed++) if (next(at(seed, cards, [], offered)).some(c => of('resonance').cards.includes(c))) n++; return n / 300; };
    for (const n of [share([]), share(['eddy', 'flood'], [['cinder-palm', 'foxfire', 'wind-cutter', 'riptide']]), share(['eddy', 'flood'], [])]) { expect(n).toBeGreaterThan(0.2); expect(n).toBeLessThan(0.8); }
  });
  test('a chest holds a relic for the build and one that starts another', () => {
    const chest = (seed: number, cards: string[], relics: string[] = [], open = EVERYTHING): string[] => {
      const r = structuredClone({ ...at(seed, cards, relics), open }), n = r.map[CHESTS]![0]!, from = r.map[CHESTS - 1]!.find(x => x.next.includes(n.col))!;
      r.path = r.map.slice(0, CHESTS).map((row, i) => ({ row: i, col: i === CHESTS - 1 ? from.col : row[0]!.col })); r.screen = { k: 'map' };
      const s = R.travel(r, n.row, n.col).screen; if (s.k !== 'reward') throw new Error('no chest'); return s.relics;
    };
    const owner = (id: string) => lists.findIndex(b => b.relics.includes(id));
    for (let seed = 0; seed < 100; seed++) {
      const got = chest(seed, ['ember-rain', 'stoke', 'backdraft']);
      expect(got.filter(id => of('wildfire').relics.includes(id)).length).toBe(1);
      expect(got.map(owner)).not.toContain(-1);
      const any = chest(seed, []).map(owner); expect(any).not.toContain(-1); expect(any[0]).not.toBe(any[1]);
      // Every relic of the build owned already: two that start others. Every build relic owned: two of the rest.
      expect(chest(seed, ['ember-rain', 'stoke'], [...of('wildfire').relics]).some(id => of('wildfire').relics.includes(id))).toBe(false);
      const rest = chest(seed, [], lists.flatMap(b => b.relics)); expect([rest.length, ...rest.map(owner)]).toEqual([2, -1, -1]);
      // On a new save as well.
      expect(chest(seed, ['ember-rain', 'stoke'], [], NOTHING).filter(id => of('wildfire').relics.includes(id)).length).toBe(1);
    }
  });
});
