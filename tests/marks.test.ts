// Marks on you, tides, the finisher and bosses that change halfway.
import { describe, expect, test } from 'vitest';
import { ENEMIES, FIGHTS, BRANDED, traitBrief, traitText } from '../src/content/enemies.ts';
import { REACTIONS } from '../src/content/elements.ts';
import { CARD_LIST } from '../src/content/cards.ts';
import { HEROES } from '../src/content/heroes.ts';
import { TIDES } from '../src/content/tides.ts';
import { aim, blow, dullness, endTurn, finisherReady, foes, forecast, halved, meterAfter, nextAttack, playCard, quiet, resolve, startCombat, strength, unleash, waveIn, wouldReact, type Combat, type Outcome } from '../src/core/combat.ts';
import { bank, newMeta, parseMeta, witness } from '../src/core/meta.ts';
import { FLOODED, HIGH } from '../src/core/map.ts';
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
    // Turn 2: on its first turn the Knight only raises its guard.
    const s = fight('barnacle-knight', ['tidal-fist', 'rock-wall'], { brand: 1, turn: 2, atk: 28, guard: 0 });
    expect(blow(s, s.atk)).toBe(s.atk + BRANDED);
    expect(forecast(s).raw).toBe(s.atk + BRANDED);
    expect(play(s, 0).brand).toBe(1);
    const washed = play(s, 1);
    expect([washed.brand, forecast(s, resolve(s, s.hand[1]!)).raw]).toEqual([null, s.atk]);
    expect(s.hp - end(s).hp).toBe(s.atk + BRANDED);
  });
  test('washing with another element counts as a mixed reaction, with the same one it does not', () => {
    const s = fight('barnacle-knight', ['rock-wall'], { brand: 1, mark: null }), same = { ...s, brand: 5 as const };
    expect([play(s).reactions, play(s).meter]).toEqual([1, 1]);
    expect([play(same).brand, play(same).reactions, play(same).meter]).toEqual([null, 0, 0]);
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
  test('only normal fights from the fourth stop on carry it, a little under half, and they pay more', () => {
    let wet = 0, all = 0;
    for (let i = 0; i < 200; i++) for (const n of R.newRun(`t${i}`, hash(`t${i}`)).map.flat()) {
      if (n.type === 'fight' && n.row >= HIGH) { all++; if (n.tide) wet++; } else expect(n.tide).toBeUndefined();
    }
    expect(Math.abs(wet / all - FLOODED)).toBeLessThan(0.07);
    const run = R.newRun('pay', 3), at = (t: boolean): R.Run => ({ ...run, map: run.map.map((row, r) => r === 1 ? row.map(n => ({ ...n, type: 'fight' as const, tide: t })) : row), path: [{ row: 0, col: run.map[0]![0]!.col }], screen: { k: 'map' } });
    const won = (r: R.Run) => { const f = R.travel(r, 1, R.reachable(r)[0]!.col); if (f.screen.k !== 'combat') throw new Error(); return [f.screen.combat.tide?.name, R.finishCombat(R.setCombat(f, { ...f.screen.combat, over: 'win' })).gold] as const; };
    const [name, more] = won(at(true)), [none, less] = won(at(false));
    expect([name, none, more - less]).toEqual([tide.name, undefined, tide.gold]);
  });
});

describe('the finisher', () => {
  const f = HEROES.exile!.finisher;
  test('is ready when the meter is full, which takes mixed reactions at full strength', () => {
    let s = fight('barnacle-knight', ['tidal-fist', 'sky-talon', 'tidal-fist', 'flame-wave'], { foe: 999 });
    s = play(play(s)); expect(s.meter).toBe(1);
    // The same one again is weakened and breaks nothing; another one does.
    expect([play(s, 0).meter, play(s, 1).meter]).toEqual([1, 2]);
    expect(play({ ...s, fresh: [] }, 0).meter).toBe(2);
    expect([f.links - 1, f.links].map(meter => finisherReady({ ...s, meter }))).toEqual([false, true]);
  });
  test('hits every enemy past armour and rules, restores weakened reactions and starts over', () => {
    const s = fight('squire-and-lamplighter', [], { meter: f.links, armour: 50, fresh: ['01', '01'] }), n = unleash(s).at(-1)!.s;
    expect(unleash({ ...s, meter: f.links - 1 })).toEqual([]);
    expect(foes(s).map((x, i) => x.foe - foes(n)[i]!.foe)).toEqual([f.damage, f.damage]);
    expect([n.meter, strength(s, '01'), strength(n, '01'), n.left, finisherReady(n)]).toEqual([0, 0, 1, s.left, false]);
    expect(unleash({ ...s, foe: 5, other: { ...s.other!, foe: 5 } }).at(-1)!.s.over).toBe('win');
  });
  test('its words match its numbers', () => {
    for (const h of Object.values(HEROES)) { expect(h.finisher.text).toContain(String(h.finisher.damage)); expect(h.rule.brief).toContain(`+${h.rule.damage}`); }
  });
  test('the meter a card shows beforehand is the meter it leaves', () => {
    for (const enemy of ['barnacle-knight', 'salt-sisters']) for (const mark of [null, 0, 1] as const) for (const fresh of [[], ['01'], ['01', '01'], ['04']]) for (const brand of [null, 1] as const) for (const meter of [0, f.links - 1]) for (const c of CARD_LIST) {
      const s = fight(enemy, [c.id], { mark, fresh, brand, meter });
      expect(play({ ...s, foe: 999 }).meter, `${c.id} ${enemy} ${mark} ${fresh} ${brand}`).toBe(meterAfter(s, resolve(s, s.hand[0]!)));
    }
  });
  test('the practice duel has none', () => expect(finisherReady({ ...fight('heron-duel', []), hero: null, meter: 99 })).toBe(false));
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
  test('gives you one quiet turn at most, never two in a row', () => {
    for (const e of changing) for (let turn = 1; turn <= 6; turn++) {
      const s = { ...fight(e.id, []), turn, hp: 9999, maxHp: 9999, shield: 9999 }, half = { ...s, foe: Math.floor(s.foeMax / 2) }, n = end(half);
      expect(n.enemy).toBe(`${e.id}-2`);
      expect(quiet(n), `${e.id} changes on turn ${turn}`).toBe(!quiet(half));
      // After its quiet turn comes its heaviest blow, and you were told so.
      const blowTurn = quiet(n) ? end({ ...n, hp: 9999, shield: 9999 }) : n;
      expect(blowTurn.atk).toBe(nextAttack(quiet(n) ? n : half));
      expect(blowTurn.atk).toBeGreaterThan(50);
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

test('aiming keeps the mark on you, the meter and the tide', () => {
  const s = fight('salt-sisters', [], { brand: 1, meter: 3 }, TIDES[0]!), t = aim(s, 1);
  expect([t.brand, t.meter, t.tide]).toEqual([1, 3, TIDES[0]]);
});

describe('weakening an enemy on a turn without an attack', () => {
  // The Wretch strikes, waits, then strikes hard.
  const wait = (more: Partial<Combat> = {}) => fight('candle-wretch', ['gale-step', 'gale-step'], { turn: 2, atk: 0, guard: 0, mark: 0, foe: 999, foeMax: 999, ...more });
  test('counts for its next attack, once', () => {
    const s = wait(), due = nextAttack(s), r = resolve(s, s.hand[0]!), n = play(s);
    expect([r.atk, r.text]).toEqual([0, expect.stringContaining('next attack')]);
    const less = due - nextAttack(n);
    expect(less).toBeGreaterThan(0);
    expect(dullness(n, n)).toBe(`−${less}`);
    const hit = end(n), after = end({ ...hit, shield: 999 });
    expect([hit.atk, hit.dull ?? null]).toEqual([due - less, null]);
    expect(nextAttack(hit)).toBe(nextAttack(end(s)));
    expect(after.dull ?? null).toBeNull();
  });
  test('waits for an attack, however long that takes', () => {
    const s = play(wait()), still = end({ ...s, enemy: 'tide-acolyte', turn: 2 });
    expect(still.atk ? still.dull ?? null : still.dull).toEqual(still.atk ? null : s.dull);
  });
  test('takes at most half off, however much is piled up', () => {
    const s = wait({ hand: Array.from({ length: 6 }, () => card('gale-step')), left: 9 }), due = nextAttack(s);
    let n = s;
    for (let i = 0; i < 6; i++) n = play({ ...n, mark: 0, fresh: [] });
    expect([halved(s), halved(n), nextAttack(n), end(n).atk]).toEqual([false, true, Math.floor(due / 2), Math.floor(due / 2)]);
    // Once the attack is there, it can still be brought down to nothing.
    let hit = { ...end(n), hand: Array.from({ length: 9 }, () => card('gale-step')), left: 99 };
    for (let i = 0; i < 9; i++) hit = play({ ...hit, mark: 0, fresh: [] });
    expect(hit.atk).toBe(0);
  });
  test('works on a turn with an attack as it always did', () => {
    const s = fight('candle-wretch', ['gale-step'], { mark: 0, foe: 999, foeMax: 999 }), n = play(s);
    expect(n.atk).toBeLessThan(s.atk);
    expect(n.dull ?? null).toBeNull();
    expect(nextAttack(n)).toBe(nextAttack(s));
  });
  test('stays with the enemy it was meant for', () => {
    // On its second turn the Harpooner aims, while the Page strikes.
    const s = end(fight('page-and-harpooner', [], { shield: 999 })), n = play({ ...s, hand: [card('gale-step')], left: 9, mark: 0 });
    expect([!!n.dull, !!n.other!.dull, !!aim(n, 1).other!.dull]).toEqual([true, false, true]);
  });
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
    let r = R.newRun(seed, hash(seed));
    const at = R.reachable(r)[0]!;
    r = { ...r, path: [{ row: at.row, col: at.col }], screen: { k: 'event', id, done: null, gained: null } };
    const told = R.lurking(r, kind), met = R.leaveEvent(R.chooseEvent(r, i));
    if (met.screen.k !== 'combat') throw new Error('no fight');
    expect(foes(met.screen.combat).map(x => ({ name: ENEMIES[x.enemy]!.name, hp: x.foeMax }))).toEqual(told);
  }
});

describe('repeating a reaction', () => {
  const at = (k: string, used: number, hand: string[], more: Partial<Combat> = {}) => fight('tide-acolyte', hand, { mark: Number(k[0]) as 0, fresh: Array(used).fill(k), foe: 999, foeMax: 999, turn: 2, atk: 20, armour: 10, ...more });
  test('is full, then half, then nothing, and full again next turn', () => {
    let s = at('01', 0, Array.from({ length: 5 }, (_, i) => (i % 2 ? 'tidal-fist' : 'flame-wave')));
    const seen = [];
    for (let i = 0; i < 4; i++) { const r = resolve(s, s.hand[0]!); seen.push([r.weak, r.locked]); s = play(s); }
    expect(seen).toEqual([[false, false], [true, false], [false, true], [false, true]]);
    expect(strength(end({ ...s, shield: 999 }), '01')).toBe(1);
  });
  test('another reaction in between changes nothing, and Resonance never weakens', () => {
    const s = at('01', 1, ['flame-wave']);
    expect([strength({ ...s, fresh: ['01', '04'] }, '01'), strength({ ...s, fresh: ['01', '04'] }, '04'), strength(s, 'same'), strength(s, '')]).toEqual([0.5, 0.5, 1, 1]);
  });
  test('every reaction still does what its weakened text says', () => {
    const cards = ['tidal-fist', 'flame-wave', 'icicle-lance', 'sky-talon', 'wind-cutter', 'rock-wall'], out = (k: string, used: number) => resolve(at(k, used, [cards[Number(k[1])]!]), { uid: 1, id: cards[Number(k[1])]!, up: false });
    for (const [k, { weak, text }] of Object.entries(REACTIONS)) {
      const [full, half, none] = [0, 1, 2].map(n => out(k, n)) as [Outcome, Outcome, Outcome], gain = (o: Outcome) => ({ damage: o.damage - none.damage, block: o.block - none.block, draw: o.draw - none.draw, atk: none.atk - o.atk, burn: o.burn, magma: o.magma });
      expect([half.weak, half.text, none.text], k).toEqual([true, weak, 'Used up this turn.']);
      const [a, b] = [gain(full), gain(half)];
      expect(Object.values(b).some(n => n > 0), `${k} still does something`).toBe(true);
      for (const key of ['damage', 'block', 'draw', 'atk', 'magma'] as const) if (k !== '02') expect([b[key] <= a[key], b[key] * 2 >= a[key] - 1], `${k} ${key}`).toEqual([true, true]);
      // The numbers in the texts are the numbers of the rules.
      for (const [words, g] of [[text, a], [weak, b]] as const) for (const n of k === '14' ? [] : words.match(/\d+(?![\d%])/g) ?? []) expect(Object.values(g), `${k}: ${words}`).toContain(Number(n));
    }
  });
  test('a weakened Freeze only slows an enemy, and slows a boss less', () => {
    const s = at('02', 1, ['ice-guard']), r = (thawed: boolean) => resolve({ ...s, thawed }, s.hand[0]!);
    expect([r(false).freeze, r(false).atk, r(true).freeze, r(true).atk]).toEqual([false, 10, false, 15]);
  });
  test('the card in the hand says so beforehand', () => {
    const would = (n: number) => { const s = at('01', n, ['flame-wave']), w = wouldReact(s, s.hand[0]!)!; return [w.weak, w.spent]; };
    expect([0, 1, 2].map(would)).toEqual([[false, false], [true, false], [false, true]]);
  });
  test('the same reaction on two enemies counts as one use and one link', () => {
    const s = fight('squire-and-lamplighter', ['flood'], { mark: 1, foe: 999 }), after = play({ ...s, other: { ...s.other!, mark: 1 as const, foe: 999 } });
    expect([after.reactions, strength(after, '01'), after.meter]).toEqual([2, 0.5, 1]);
  });
  test('Smother skips the half', () => expect([0, 1, 2].map(n => strength(fight('hollow-abbot', [], { fresh: Array(n).fill('01') }), '01'))).toEqual([1, 0, 0]));
  test('the practice duel rests after a single use instead', () => {
    let s: Combat = { ...startCombat({ enemy: 'heron-duel', hp: 200, maxHp: 200, deck: Array.from({ length: 12 }, () => card('rock-wall')), relics: [], seed: 5 }), hand: [card('flame-wave'), card('tidal-fist')], left: 9, mark: 0 };
    s = play(s);
    expect([s.hero, s.locks['01'], resolve(s, s.hand[0]!).weak]).toEqual([null, s.turn + 1, false]);
  });
  test("Saint's Hourglass: nothing weakens, and the first mixed reaction each turn draws a card", () => {
    const relics = ['saints-hourglass'], s = fight('barnacle-knight', ['flame-wave', 'tidal-fist'], { relics, mark: 0, foe: 999, foeMax: 999 }), plain = { ...s, relics: [] };
    expect([resolve(s, s.hand[0]!).draw - resolve(plain, s.hand[0]!).draw, resolve(play(s), s.hand[1]!).draw]).toEqual([1, 0]);
    expect(strength({ ...s, fresh: ['01', '01', '01'] }, '01')).toBe(1);
  });
});

test('the one-line rules fit on a line and agree with the full ones', () => {
  for (const e of Object.values(ENEMIES)) for (const t of e.traits) {
    const line = traitBrief(t), whole = traitText(t, e.kind);
    expect(line.length, line).toBeLessThanOrEqual(66);
    expect(line, line).not.toMatch(/\.$/);
    for (const n of line.match(/\d+/g) ?? []) expect(whole, `${e.name}: ${line}`).toContain(n);
  }
  for (const h of Object.values(HEROES)) for (const line of [h.rule.brief, h.finisher.brief]) expect(line.length, line).toBeLessThanOrEqual(66);
});
