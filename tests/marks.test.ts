// Marks on you, tides, the finisher and bosses that change halfway.
import { describe, expect, test } from 'vitest';
import { ENEMIES, FIGHTS, BRANDED } from '../src/content/enemies.ts';
import { CARD_LIST } from '../src/content/cards.ts';
import { HEROES } from '../src/content/heroes.ts';
import { TIDES } from '../src/content/tides.ts';
import { aim, blow, breaks, endTurn, finisherDamage, finisherReady, foes, forecast, nextAttack, playCard, resolve, startCombat, unleash, waveIn, type Combat } from '../src/core/combat.ts';
import { bank, newMeta, parseMeta, witness } from '../src/core/meta.ts';
import * as R from '../src/core/run.ts';
import { hash } from '../src/core/rng.ts';
import type { CardInst } from '../src/core/types.ts';
import { playRun } from '../tools/bots.ts';

let uid = 9000;
const card = (id: string, up = false): CardInst => ({ uid: uid++, id, up });
function fight(enemy: string, hand: string[], more: Partial<Combat> = {}, tide: Combat['tide'] = null): Combat {
  const s = startCombat({ enemy, hero: 'exile', hp: 200, maxHp: 200, deck: Array.from({ length: 12 }, () => card('rock-wall')), relics: [], seed: 5, tide });
  return { ...s, hand: hand.map(id => card(id)), left: 9, ...more };
}
const play = (s: Combat, i = 0) => playCard(s, s.hand[i]!.uid).at(-1)!.s;
const end = (s: Combat) => endTurn(s).at(-1)!.s;

describe('marks on you', () => {
  test('an attack that gets through leaves one, a blocked one does not', () => {
    expect(end(fight('candle-wretch', [])).brand).toBe(1);
    expect(end(fight('candle-wretch', [], { shield: 99 })).brand).toBeNull();
    expect(end(fight('barnacle-knight', [])).brand).toBeNull();
  });
  test('attacks hit harder until a card gives Block, and the forecast knows', () => {
    const s = fight('barnacle-knight', ['tidal-fist', 'rock-wall'], { brand: 1 });
    expect(blow(s, s.atk)).toBe(s.atk + BRANDED);
    expect(forecast(s).raw).toBe(s.atk + BRANDED);
    expect(play(s, 0).brand).toBe(1);
    const washed = play(s, 1);
    expect([washed.brand, forecast(s, resolve(s, s.hand[1]!)).raw]).toEqual([null, s.atk]);
    expect(s.hp - end(s).hp).toBe(s.atk + BRANDED);
  });
  test('washing with another element counts as a mixed reaction, with the same one it does not', () => {
    const s = fight('barnacle-knight', ['rock-wall'], { brand: 1, mark: null }), same = { ...s, brand: 5 as const };
    expect([play(s).reactions, play(s).meter, play(s).chain]).toEqual([1, 1, 1]);
    expect([play(same).brand, play(same).reactions, play(same).chain]).toEqual([null, 0, 0]);
  });
});

describe('tides', () => {
  const tide = TIDES[0]!;
  test('the wave marks everyone after every second turn', () => {
    let s = fight('salt-sisters', [], { shield: 0 }, tide);
    s = { ...s, atk: 0, other: { ...s.other!, atk: 0 } };
    expect(waveIn(s)).toBe(1);
    s = end(s);
    expect([s.brand, waveIn(s)]).toEqual([null, 0]);
    s = end({ ...s, shield: 999 });
    expect([s.brand, ...foes(s).map(f => f.mark), waveIn(s)]).toEqual([0, 0, 0, 1]);
  });
  test('only normal fights after the first carry it, about three in ten, and they pay more', () => {
    let wet = 0, all = 0;
    for (let i = 0; i < 200; i++) for (const n of R.newRun(`t${i}`, hash(`t${i}`)).map.flat()) {
      if (n.type === 'fight' && n.row) { all++; if (n.tide) wet++; } else expect(n.tide).toBeUndefined();
    }
    expect(wet / all).toBeGreaterThan(0.24); expect(wet / all).toBeLessThan(0.36);
    const run = R.newRun('pay', 3), at = (t: boolean): R.Run => ({ ...run, map: run.map.map((row, r) => r === 1 ? row.map(n => ({ ...n, type: 'fight' as const, tide: t })) : row), path: [{ row: 0, col: run.map[0]![0]!.col }], screen: { k: 'map' } });
    const won = (r: R.Run) => { const f = R.travel(r, 1, R.reachable(r)[0]!.col); if (f.screen.k !== 'combat') throw new Error(); return [f.screen.combat.tide?.name, R.finishCombat(R.setCombat(f, { ...f.screen.combat, over: 'win' })).gold] as const; };
    const [name, more] = won(at(true)), [none, less] = won(at(false));
    expect([name, none, more - less]).toEqual([tide.name, undefined, tide.gold]);
  });
});

describe('the finisher', () => {
  const f = HEROES.exile!.finisher;
  test('fills with mixed reactions, but not with the same one twice in a row', () => {
    let s = fight('barnacle-knight', ['tidal-fist', 'sky-talon', 'tidal-fist'], { foe: 999 });
    s = play(play(s)); expect(s.chain).toBe(1);
    expect(play({ ...s, locks: {}, last: '' }).chain).toBe(2);
    const next = { ...s, locks: {}, hand: [card('sky-talon')], mark: 0 as const };
    expect(play(next).chain).toBe(1);
    expect(play({ ...next, last: 'x' }).chain).toBe(2);
  });
  test('hits every enemy past armour and rules, wakes resting reactions and starts over', () => {
    const s = fight('squire-and-lamplighter', [], { chain: f.links, meter: 2, armour: 50, locks: { '01': 9 } }), n = unleash(s).at(-1)!.s;
    expect(unleash({ ...s, chain: f.links - 1 })).toEqual([]);
    expect(finisherDamage(s)).toBe(f.damage + 2 * f.perMeter);
    expect(foes(s).map((x, i) => x.foe - foes(n)[i]!.foe)).toEqual([finisherDamage(s), finisherDamage(s)]);
    expect([n.chain, n.locks, n.left, finisherReady(n)]).toEqual([0, {}, s.left, false]);
    expect(unleash({ ...s, foe: 5, other: { ...s.other!, foe: 5 } }).at(-1)!.s.over).toBe('win');
  });
  test('its words match its numbers', () => {
    for (const h of Object.values(HEROES)) for (const n of [h.finisher.damage, h.finisher.perMeter]) expect(h.finisher.text).toContain(String(n));
  });
  test('what a card says it will break is what it breaks', () => {
    for (const enemy of ['barnacle-knight', 'salt-sisters']) for (const mark of [null, 0, 1] as const) for (const last of ['', '01', 'wash']) for (const brand of [null, 1] as const) for (const chain of [0, f.links - 1]) for (const c of CARD_LIST) {
      const s = fight(enemy, [c.id], { mark, last, brand, chain, locks: { '04': 1 } });
      expect(play({ ...s, foe: 999 }).chain - chain, `${c.id} ${enemy} ${mark} ${last} ${brand}`).toBe(breaks(s, resolve(s, s.hand[0]!)));
    }
  });
  test('the practice duel has none', () => expect(finisherReady({ ...fight('heron-duel', []), hero: null, chain: 99 })).toBe(false));
});

describe('second shapes', () => {
  const changing = Object.values(ENEMIES).filter(e => e.traits.some(t => t.t === 'second'));
  test('both act 1 bosses have one, announced beforehand, and nobody meets it on its own', () => {
    expect(changing.map(e => e.id).sort()).toEqual(['drowned-bishop', 'lamprey-queen']);
    for (const e of Object.values(ENEMIES)) if (e.form) for (const x of Object.values(FIGHTS)) expect(x.enemies).not.toContain(e.id);
  });
  test('comes at half health, at the end of the turn, with the next attack known beforehand', () => {
    for (const e of changing) {
      const whole = fight(e.id, []), half = { ...whole, foe: Math.floor(whole.foeMax / 2) };
      expect(end(whole).enemy).toBe(e.id);
      const n = end(half);
      expect(n.enemy).toBe(`${e.id}-2`);
      expect(n.foeMax).toBe(whole.foeMax);
      expect([nextAttack(whole), nextAttack(half)]).toEqual([end(whole).atk, n.atk]);
    }
  });
});

test('the next attack shown is the one that comes, when nothing more happens', () => {
  for (const id of Object.keys(FIGHTS)) for (let turn = 1; turn < 8; turn++) {
    let s = fight(id, [], { hp: 9999, maxHp: 9999 });
    for (let t = 1; t < turn; t++) s = end(s);
    const said = foes(s).map(f => nextAttack(s, f)), n = end(s);
    expect(foes(n).map(f => f.atk), `${id} turn ${turn}`).toEqual(said);
  }
});

test('the collection fills up as a run goes on, and survives saving', () => {
  let m = newMeta(), before: R.Run | null = null;
  const run = playRun('book', 'planner', undefined, r => { m = witness(m, before, r); before = r; });
  m = bank(witness(m, before, run), run);
  const met = Object.values(m.seen.enemies);
  expect(met.length).toBeGreaterThan(3);
  expect(met.reduce((a, b) => a + b, 0)).toBeGreaterThan(2);
  expect(m.seen.cards.length).toBeGreaterThan(12);
  expect(Object.keys(m.seen.reactions).length).toBeGreaterThan(3);
  expect(parseMeta(JSON.stringify(m))).toEqual(m);
  expect(witness(m, run, run)).toBe(m);
});

test('aiming keeps the mark on you, the chain and the tide', () => {
  const s = fight('salt-sisters', [], { brand: 1, chain: 3 }, TIDES[0]!), t = aim(s, 1);
  expect([t.brand, t.chain, t.tide]).toEqual([1, 3, TIDES[0]]);
});

test('bosses are too strong to be frozen: Freeze only ever halves their attack', () => {
  for (const id of ['drowned-bishop', 'lamprey-queen', 'candle-king']) {
    const s = fight(id, ['ice-guard', 'absolute-zero'], { mark: 0 });
    expect([play(s).frozen, play(s).atk, play(s, 1).atk]).toEqual([false, Math.floor(s.atk / 2), Math.floor(s.atk / 2)]);
  }
  expect(play(fight('bell-warden', ['ice-guard'], { mark: 0 })).frozen).toBe(true);
});

test('an event says which enemy it hides, and keeps its word', () => {
  for (const seed of ['A', 'B', 'C', 'D']) for (const [id, i, kind] of [['lit-wreck', 0, 'normal'], ['buried-bell', 0, 'elite']] as const) {
    let r = R.newRun(seed, hash(seed)); r = R.chooseKeepsake(r, r.screen.k === 'keepsake' ? r.screen.relics[0]! : '');
    const at = R.reachable(r)[0]!;
    r = { ...r, path: [{ row: at.row, col: at.col }], screen: { k: 'event', id, done: null, gained: null } };
    const told = R.lurking(r, kind), met = R.leaveEvent(R.chooseEvent(r, i));
    if (met.screen.k !== 'combat') throw new Error('no fight');
    expect(foes(met.screen.combat).map(x => ({ name: ENEMIES[x.enemy]!.name, hp: x.foeMax }))).toEqual(told);
  }
});
