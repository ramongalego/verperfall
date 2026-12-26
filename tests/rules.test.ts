import { describe, expect, test } from 'vitest';
import { affordable, aim, endTurn, foes, forecast, nextAttack, pierce, quiet, special, playCard, resolve, startCombat, wouldReact, type Combat } from '../src/core/combat.ts';
import type { CardInst } from '../src/core/types.ts';
import { CARD_LIST, stats } from '../src/content/cards.ts';
import { ENEMIES, FIGHTS, fightsFor } from '../src/content/enemies.ts';

let uid = 1000;
const card = (id: string, up = false): CardInst => ({ uid: uid++, id, up });
/** A fight with a known hand. */
function fight(enemy: string, hand: string[], more: Partial<Combat> = {}, relics: string[] = []): Combat {
  const s = startCombat({ enemy, hp: 50, maxHp: 55, deck: Array.from({ length: 12 }, () => card('rock-wall')), relics, seed: 5 });
  return { ...s, hand: hand.map(id => card(id)), left: 9, ...more };
}
const play = (s: Combat, i = 0) => playCard(s, s.hand[i]!.uid).at(-1)!.s;
const end = (s: Combat) => endTurn(s).at(-1)!.s;
const hurt = (s: Combat, i = 0) => resolve(s, s.hand[i]!).hurt;

describe('enemies', () => {
  test('Tide Acolyte is marked with water, re-marks itself, and Freeze stops that', () => {
    let s = fight('tide-acolyte', ['ice-guard', 'sky-talon']);
    expect(s.mark).toBe(0);
    s = play(s, 1);
    expect(s.mark).toBe(3);
    expect(end(s).mark).toBe(0);
    s = fight('tide-acolyte', ['ice-guard']);
    s = play(s);
    expect(s.frozen).toBe(true);
    expect(end(s).mark).toBe(2);
    expect(end(s).hp).toBe(50);
  });
  test('The Candle King loses its mark on a mixed reaction', () => {
    const s = fight('candle-king', ['tidal-fist', 'sky-talon', 'flame-wave']);
    const a = play(play(s));
    expect(a.mark).toBeNull();
    expect(a.reactions).toBe(1);
  });
  test('Barnacle Knight caps plain hits but not mixed reactions', () => {
    const s = fight('barnacle-knight', ['tidal-fist', 'sky-talon', 'thunderhead']);
    expect(hurt(s, 2)).toBe(7);
    expect(hurt(play(s))).toBe(16);
  });
  test('cards cost actions, and cannot be played without enough', () => {
    const s = fight('heron-duel', ['cairn', 'thunderhead', 'static-step'], { left: 3 });
    expect(play(s, 0).left).toBe(1);
    expect(playCard(play(s, 0), s.hand[1]!.uid)).toEqual([]);
    expect(play(s, 1).left).toBe(0);
    expect(play(play(s, 1), 1).left).toBe(0);
  });
  test('Bell Warden attacks harder for each card of the tolled element', () => {
    const s = fight('bell-warden', ['tidal-fist', 'sky-talon'], { toll: 3, turn: 2, atk: 26 });
    expect(play(s, 1).atk).toBe(s.atk + 4);
    expect(play(s, 0).atk).toBe(s.atk);
  });
  test('the tolled element is always one the deck contains', () => {
    const s = startCombat({ enemy: 'bell-warden', hp: 50, maxHp: 50, deck: ['tidal-fist', 'sky-talon'].map(id => card(id)), relics: [], seed: 1 });
    expect([0, 3]).toContain(s.toll);
  });
  test('Ash Heron cycles its mark and enrages at half health', () => {
    let s = fight('ash-heron', [], { hp: 900 });
    s = end(s); expect(s.mark).toBe(1);
    s = end(s); expect(s.mark).toBe(5);
    s = end({ ...s, foe: 100, hp: 900 });
    expect([s.mark, s.enraged]).toEqual([3, true]);
    const heron = ENEMIES['ash-heron']!;
    expect(s.atk).toBe(heron.intents[3]![0] + 3 * heron.rise + 5);
  });
});

describe('cards', () => {
  const base = (hand: string[], more: Partial<Combat> = {}, relics: string[] = []) => fight('heron-duel', hand, more, relics);
  test('Undertow grows with reactions, Rising Gale with its own element', () => {
    expect(hurt(base(['undertow'], { reactions: 3 }))).toBe(7 + 3 * 8);
    expect(hurt(base(['rising-gale'], { played: [4, 4, 1] }))).toBe(11 + 2 * 9);
  });
  test('Glacier Slam and Landslide hit with your block', () => {
    expect(hurt(base(['glacier-slam'], { shield: 20 }))).toBe(28);
    expect(hurt(base(['landslide'], { shield: 21 }))).toBe(18);
  });
  test('Cold Vigil reacts but leaves the old mark', () => {
    const s = play(base(['cold-vigil'], { mark: 0 }));
    expect([s.frozen, s.mark]).toEqual([true, 0]);
    expect(play(base(['cold-vigil'])).mark).toBe(2);
  });
  test('Static Step is free, Thunderhead leaves the deck', () => {
    expect(play(base(['static-step'])).left).toBe(9);
    const s = play(base(['thunderhead']));
    expect([s.used.length, s.gone.length]).toEqual([0, 1]);
  });
  test('Kindled Oath stacks burn, Wildfire only refreshes it', () => {
    expect(play(base(['kindled-oath'], { burn: 2 })).burn).toBe(4);
    expect(play(base(['foxfire'], { mark: 4, burn: 1 })).burn).toBe(2);
    expect(play(base(['foxfire'], { mark: 4, burn: 4 })).burn).toBe(4);
  });
  test('every upgrade changes something for the better', () => {
    for (const c of CARD_LIST) {
      const a = stats({ id: c.id, up: false }), b = stats({ id: c.id, up: true });
      const keys = Object.keys(c.upgrade) as (keyof typeof c.upgrade)[];
      if (c.rarity === 'junk') continue;
      expect(keys.length, c.id).toBeGreaterThan(0);
      for (const k of keys) if (k === 'cost') expect(b.cost).toBeLessThan(a.cost); else { const sum = (v: unknown) => typeof v === 'object' ? Object.values(v!).reduce((n, x) => n + x, 0) : Number(v); expect(sum(b[k]), `${c.id} ${k}`).toBeGreaterThan(sum(a[k])); }
    }
  });
});

describe('relics', () => {
  test('each fight relic does what it says', () => {
    const duel = (hand: string[], more: Partial<Combat>, relic: string) => fight('heron-duel', hand, more, [relic]);
    const start = (relic: string) => startCombat({ enemy: 'heron-duel', hp: 50, maxHp: 55, deck: Array.from({ length: 12 }, () => card('rock-wall')), relics: [relic], seed: 1 });
    expect(start('tide-pearl').shield).toBe(8);
    expect(start('fifth-candle').left).toBe(5);
    expect(end(start('fifth-candle')).left).toBe(4);
    expect(hurt(duel(['tidal-fist'], { mark: 0 }, 'saints-knuckle'))).toBe(16);
    const bell = duel(['tidal-fist', 'tidal-fist'], { mark: 0 }, 'cracked-bell');
    expect(play(bell).hand.length).toBe(2);
    expect(play(play(bell)).hand.length).toBe(1);
    expect(play(duel(['sky-talon'], { mark: 0, totalReactions: 2 }, 'storm-glass')).left).toBe(9);
    expect(end(duel([], { shield: 60, atk: 10 }, 'salt-ward')).shield).toBe(10);
    const quill = duel([], { burn: 1 }, 'ashen-quill');
    expect(end(quill).foe).toBe(quill.foe - 10);
  });
});

describe('new enemy traits', () => {
  test('Hush: the first card deals nothing but still marks', () => {
    const s = fight('wax-choir', ['tidal-fist', 'sky-talon']);
    expect([hurt(s), play(s).mark]).toEqual([0, 0]);
    expect(hurt(play(s))).toBeGreaterThan(0);
  });
  test('thorns bite through block first, and can kill', () => {
    const s = fight('tithe-collector', ['tidal-fist'], { shield: 1 });
    expect([play(s).shield, play(s).hp]).toEqual([0, 49]);
    expect(play({ ...s, shield: 0, hp: 2 }).over).toBe('loss');
  });
  test('plate armour stays until broken, leech heals by unblocked damage', () => {
    const t = fight('rust-templar', []);
    expect(t.armour).toBe(12);
    expect(end(t).armour).toBeGreaterThan(12);
    const l = fight('abyssal-leech', [], { foe: 50, atk: 20, shield: 5 });
    expect(end(l).foe).toBe(65);
  });
  test('Candle King returns once', () => {
    const s = play(fight('candle-king', ['tidal-fist'], { foe: 1 }));
    expect([s.over, s.reborn, s.foe > 50]).toEqual([null, true, true]);
    expect(play({ ...s, foe: 1, hand: [card('tidal-fist')] }).over).toBe('win');
  });
  test('Grudge grows for the whole fight, Frenzied only for the turn', () => {
    const g = fight('salt-widow', ['tidal-fist'], { mark: 0 });
    expect([play(g).atk - g.atk, play(g).might - g.might]).toEqual([2, 2]);
    const f = fight('gull-swarm', ['tidal-fist']);
    expect([play(f).atk - f.atk, play(f).might]).toEqual([1, f.might]);
  });
  test('Sea Grit joins the discard pile, does nothing, and leaves when played', () => {
    const s = end(fight('tithe-collector', [], { shield: 99 })), all = [...s.hand, ...s.pile, ...s.used].filter(c => c.id === 'grit');
    expect(all.length).toBe(3);
    const p = play({ ...s, hand: all, mark: 1, pile: [], used: [] });
    expect([p.mark, p.foe, p.gone.some(c => c.id === 'grit')]).toEqual([1, s.foe, true]);
  });
  test('a stolen action comes back the turn after', () => {
    let s = end(fight('salt-widow', [], { shield: 99 }));
    s = end({ ...s, shield: 99 });
    expect(s.left).toBe(3);
    expect(end({ ...s, shield: 99 }).left).toBe(4);
  });
  test('a lifeline saves you once', () => {
    const s = end(fight('ash-heron', [], { hp: 1, lifelines: 1 }));
    expect([s.over, s.lifelines, s.hp]).toEqual([null, 0, 16]);
    expect(end({ ...s, hp: 1 }).over).toBe('loss');
  });
});

describe('new cards', () => {
  const base = (hand: string[], more: Partial<Combat> = {}) => fight('heron-duel', hand, more);
  test('conditions only pay out when met', () => {
    expect(hurt(base(['cinder-palm'], { mark: 1 }))).toBe(12 + 14 + 5);
    expect(hurt(base(['cinder-palm']))).toBe(12);
    expect(play(base(['breaker'], { mark: 1 })).shield).toBe(12);
    expect(play(base(['breaker'])).shield).toBe(0);
    expect(play(base(['mirror-ice'])).shield).toBe(10);
    expect(play(base(['mirror-ice'], { played: [1] })).shield).toBe(6);
  });
  test('powers last for the fight', () => {
    expect(end(play(base(['rime-plate'], { atk: 0 }))).powers).toEqual(['rime']);
    expect(end(play(base(['stormheart']))).left).toBe(5);
    const guarded = play(base(['bedrock'], { shield: 40, atk: 10 }));
    expect([guarded.shield, end(guarded).shield]).toEqual([56, 46]);
    expect(hurt(play(base(['pyre-heart', 'flame-wave'])))).toBe(25);
  });
  test('Second Wind: the third card each turn gives an action and draws, and only the third', () => {
    let s = play(base(['second-wind', 'tidal-fist', 'tidal-fist', 'tidal-fist'], { pile: [card('fault-line'), card('fault-line')] }));
    const step = () => { const { left, hand } = s; s = play(s); return [s.left - left, s.hand.length - hand.length]; };
    expect([step(), step(), step()]).toEqual([[-1, -1], [0, 0], [-1, -1]]);
    // Sea Grit has no element, so it does not count as a card played.
    expect(play(base(['grit'], { powers: ['breath'], played: [1, 1] })).left).toBe(8);
  });
  test('Immolate never kills you', () => expect(play(base(['immolate'], { hp: 2 })).hp).toBe(1));
  test('only once-per-fight cards give actions back', () => CARD_LIST.forEach(c => { const s = stats({ id: c.id, up: true }); if (s.gain) expect(s.once, c.id).toBe(true); }));
});

describe('fights that turn deadly', () => {
  test('no enemy but the practice one can be waited out: its attacks grow every turn, or when it gathers strength', () => {
    for (const e of Object.values(ENEMIES)) expect(e.rise > 0 || e.intents.some(x => x[2]?.grow), e.id).toBe(e.id !== 'heron-duel');
    const { intents, rise } = ENEMIES['wax-choir']!;
    let s = fight('wax-choir', [], { hp: 999 });
    for (let turn = 0; turn < 7; turn++, s = end(s)) expect(s.atk).toBe(intents[turn % intents.length]![0] + turn * rise);
  });
  test('part of a piercing attack ignores Block', () => {
    const s = fight('hollow-abbot', [], { shield: 99 }), through = pierce(s, s.atk);
    expect(through).toBeGreaterThan(0);
    expect(forecast(s).lost).toBe(through);
    expect([end(s).hp, pierce(s, 2), pierce(fight('tide-acolyte', []), 20)]).toEqual([50 - through, 2, 0]);
  });
  test('an enemy freezes whole once a fight, then Freeze halves its attack', () => {
    let s = play(fight('candle-king', ['ice-guard'], { mark: 0, hero: 'exile' }));
    expect([s.frozen, s.thawed]).toEqual([true, true]);
    s = { ...end({ ...end(s), hp: 50 }), hand: [card('ice-guard')], left: 4, mark: 0, atk: 21 };
    expect(resolve(s, s.hand[0]!)).toMatchObject({ k: '02', freeze: false, atk: 10 });
    expect([play(s).frozen, play(s).atk]).toEqual([false, 10]);
    // The practice duel keeps the prototype's Freeze.
    const duel = play({ ...s, hero: null, thawed: false });
    expect([duel.frozen, duel.thawed]).toEqual([true, false]);
  });
  test('in a pair, each enemy thaws on its own', () => {
    const s = play(fight('page-and-harpooner', ['ice-guard'], { mark: 0, hero: 'exile' }));
    expect(foes(s).map(f => !!f.thawed)).toEqual([true, false]);
  });
});

test('the damage forecast always equals the damage you then take', () => {
  let checked = 0;
  for (const enemy of Object.keys(FIGHTS)) for (let seed = 0; seed < 40; seed++) {
    let s = startCombat({ enemy, hp: 400, maxHp: 400, deck: CARD_LIST.map(c => card(c.id)), relics: ['ashen-quill', 'salt-ward'], seed });
    for (let i = 0; !s.over && i < 60; i++) {
      if (s.other && (seed + i) % 3 === 0) s = aim(s, s.other.slot);
      const open = s.hand.filter(c => affordable(s, c));
      if (open.length && (seed * 7 + i * 13) % 5) {
        const c = open[(seed + i) % open.length]!, said = forecast(s, resolve(s, c));
        s = playCard(s, c.uid).at(-1)!.s;
        if (!s.over) expect(forecast(s).lost).toBe(said.lost);
      } else {
        const said = Math.min(s.hp, forecast(s).lost), steps = endTurn(s), took = s.hp - steps.at(-1)!.s.hp;
        expect(took).toBe(said);
        s = steps.at(-1)!.s; checked++;
      }
    }
  }
  expect(checked).toBeGreaterThan(200);
});

describe('two enemies', () => {
  const pair = (id: string, hand: string[], more: Partial<Combat> = {}) => fight(id, hand, more);
  const other = (s: Combat) => s.other!;
  test('aiming swaps the target and changes nothing else', () => {
    const s = pair('page-and-harpooner', ['tidal-fist']), t = aim(s, 1);
    expect([s.enemy, t.enemy, other(t).enemy]).toEqual(['harpooner', 'drowned-page', 'harpooner']);
    expect(aim(t, 0)).toEqual(s);
    expect(aim(s, 0)).toBe(s);
    expect(forecast(t)).toEqual(forecast(s));
  });
  test('a card only touches the enemy you aim at, and marks are separate', () => {
    const s = pair('page-and-harpooner', ['tidal-fist', 'sky-talon']), a = play(aim(s, 1));
    expect(foes(a).map(f => f.mark)).toEqual([null, 0]);
    expect(foes(a)[0]!.foe).toBe(s.foe);
    expect(resolve(a, a.hand[0]!).k).toBe('03');
    expect(resolve(aim(a, 0), a.hand[0]!).k).toBe('');
  });
  test('cards that hit all react with each mark', () => {
    const s = pair('page-and-harpooner', ['chain-arc'], { mark: 0 });
    s.other = { ...s.other!, mark: 1 };
    const r = resolve(s, s.hand[0]!), a = play(s);
    expect([r.k, r.side!.k]).toEqual(['03', '13']);
    expect(a.reactions).toBe(2);
    expect(foes(a).map((f, i) => foes(s)[i]!.foe - f.foe)).toEqual([r.hurt, r.side!.hurt]);
    expect(foes(a).map(f => f.mark)).toEqual([3, 3]);
  });
  test('both enemies attack, and Freeze stops only one', () => {
    const s = pair('page-and-harpooner', ['ice-guard'], { mark: 0 });
    expect(s.hp - end(s).hp).toBe(s.atk + other(s).atk);
    const a = play(s);
    expect(foes(a).map(f => f.frozen)).toEqual([true, false]);
    expect(a.hp - end(a).hp).toBe(Math.max(0, other(s).atk - a.shield));
  });
  test('when one falls you aim at the other, and the fight ends with the last', () => {
    let s = pair('page-and-harpooner', ['tidal-fist', 'tidal-fist'], { foe: 1 });
    const steps = playCard(s, s.hand[0]!.uid);
    expect(steps.map(x => x.e.t)).toEqual(['play', 'fall']);
    s = steps.at(-1)!.s;
    expect([s.enemy, s.other, s.over]).toEqual(['drowned-page', null, null]);
    expect(play({ ...s, foe: 1 }).over).toBe('win');
  });
  test('effects that hit all reach both: weaken, burn and Freeze', () => {
    // Turn 4 is the first one on which both attack.
    let s = pair('page-and-harpooner', ['sea-fog', 'wildfire-hymn', 'absolute-zero']);
    s = { ...s, turn: 4, atk: 15, other: { ...s.other!, atk: 13 } };
    expect(foes(play(s, 0)).map((f, i) => foes(s)[i]!.atk - f.atk)).toEqual([5, 5]);
    expect(foes(play(s, 1)).map(f => f.burn)).toEqual([3, 3]);
    const cold = play(s, 2);
    expect(foes(cold).map(f => f.frozen)).toEqual([true, true]);
    expect(end(cold).hp).toBe(s.hp);
  });
  test('the second reaction gives its Block and draw too, the card itself only once', () => {
    const s = pair('page-and-harpooner', ['quake', 'static-field'], { mark: 0 });
    s.other = { ...s.other!, mark: 0 };
    expect(resolve(s, s.hand[0]!).block).toBe(9 + 8 + 8);
    expect(resolve(s, s.hand[1]!).draw).toBe(2);
    expect(resolve({ ...s, mark: null }, s.hand[0]!).block).toBe(9 + 8);
    expect(resolve({ ...s, mark: null, other: { ...s.other, mark: null } }, s.hand[0]!).block).toBe(9);
  });
  test('one card can finish both', () => {
    const s = pair('page-and-harpooner', ['flood'], { foe: 1 });
    s.other = { ...s.other!, foe: 1 };
    expect(playCard(s, s.hand[0]!.uid).map(x => x.e.t)).toEqual(['play', 'win']);
  });
  test('Shield Wall halves damage to the partner, not to itself', () => {
    const s = pair('squire-and-lamplighter', ['tidal-fist']), full = hurt(fight('tide-acolyte', ['tidal-fist'], { mark: null }));
    expect(hurt(aim(s, 0))).toBe(full);
    expect(hurt(aim(s, 1))).toBe(Math.floor(full / 2));
    expect(hurt({ ...aim(s, 1), other: null })).toBe(full);
  });
  test('Grief makes the survivor hit harder, at once and later', () => {
    const s = pair('salt-sisters', ['tidal-fist'], { foe: 1 }), a = play(s);
    expect(a.atk).toBe(other(s).atk + 6);
    expect(a.might).toBe(other(s).might + 6);
  });
  test('Unison puts a mark on both', () => expect(foes(play(pair('bone-duet', ['sky-talon']))).map(f => f.mark)).toEqual([3, 3]));
  test('Bandages heal the partner every turn, unless frozen', () => {
    const s = pair('page-and-harpooner', ['tidal-fist'], { hp: 55 }), a = play(s), page = other(a);
    expect(end(a).foe - a.foe).toBe(6);
    expect(end({ ...a, other: { ...page, frozen: true } }).foe).toBe(a.foe);
  });
  test('no pair is offered as the first fight, and minor enemies never fight alone', () => {
    expect(Object.values(FIGHTS).filter(f => f.enemies.length === 1 && ENEMIES[f.id]!.kind === 'minor')).toEqual([]);
    expect(Object.values(ENEMIES).filter(e => e.kind === 'minor' && !Object.values(FIGHTS).some(f => f.enemies.includes(e.id)))).toEqual([]);
  });
});

describe('newer single enemies', () => {
  test('Brittle adds damage for each reaction this turn', () => expect(hurt(fight('glass-saint', ['tidal-fist'], { reactions: 2 })) - hurt(fight('glass-saint', ['tidal-fist']))).toBe(10));
  test('Shifting Tide halves a different element each turn', () => {
    const s = fight('tide-oracle', ['tidal-fist', 'flame-wave']), late = { ...s, turn: 2 };
    expect(hurt(s)).toBe(Math.floor(hurt(late) / 2));
    expect(hurt(late, 1)).toBe(Math.floor(hurt(s, 1) / 2));
  });
  test('Lit Fuse goes off every third turn', () => {
    let s = fight('powder-penitent', [], { hp: 999 });
    const seen = [s.atk];
    for (let i = 0; i < 2; i++) { s = end(s); seen.push(s.atk); }
    expect(seen[2]).toBeGreaterThan(2 * Math.max(...seen.slice(0, 2)));
  });
});

describe('the reaction named over a card in the hand', () => {
  const said = (s: Combat) => s.hand.map(c => wouldReact(s, c)?.name ?? '');
  test('mixed reactions only: not the first mark, not Resonance, not Sea Grit', () => {
    const hand = ['tidal-fist', 'flame-wave', 'rock-wall', 'grit'];
    expect(said(fight('barnacle-knight', hand, { mark: null }))).toEqual(['', '', '', '']);
    expect(said(fight('barnacle-knight', hand, { mark: 0 }))).toEqual(['', 'Vaporise', 'Mudslide', '']);
  });
  test('a used-up reaction is named as spent', () => expect(said(fight('barnacle-knight', ['flame-wave', 'rock-wall'], { mark: 0, hero: 'exile', fresh: ['01', '01'] }))).toEqual(['Vaporise spent', 'Mudslide']));
  test('follows your aim, and a card that hits everyone counts both enemies', () => {
    const s = fight('squire-and-lamplighter', ['flame-wave', 'howling-dark'], { mark: null }), two = { ...s, other: { ...s.other!, mark: 0 as const } };
    expect(said(two)).toEqual(['', 'Mist']);
    expect(said(aim(two, two.other.slot))).toEqual(['Vaporise', 'Mist']);
    expect(wouldReact(two, two.hand[1]!)!.mark).toBe(0);
  });
});

describe('turns without an attack', () => {
  const first = [...fightsFor(0, 'normal'), ...fightsFor(0, 'elite'), ...fightsFor(0, 'boss')].flatMap(id => FIGHTS[id]!.enemies), act1 = [...new Set(first)].flatMap(id => [ENEMIES[id]!, ENEMIES[`${id}-2`]].filter(e => e !== undefined));
  test('every enemy of act 1 has them, never two in a row, and never only them', () => {
    expect(act1.length).toBeGreaterThan(14);
    for (const { id, intents } of act1) {
      const quiet = intents.map(x => !x[0]);
      expect([quiet.includes(true), quiet.includes(false), quiet.some((q, i) => q && quiet[(i + 1) % quiet.length])], id).toEqual([true, true, false]);
    }
  });
  test('two enemies share them out: in the first four turns somebody attacks at least three times', () => {
    for (const id of fightsFor(0, 'normal').filter(f => FIGHTS[f]!.enemies.length > 1)) {
      const loud = [0, 1, 2, 3].filter(t => FIGHTS[id]!.enemies.some(e => { const { intents } = ENEMIES[e]!; return intents[t % intents.length]![0]; }));
      expect(loud.length, id).toBeGreaterThanOrEqual(3);
    }
  });
  test('nothing makes an enemy hit on one: not strength, not rage, not an element on you', () => {
    let s = fight('tide-acolyte', ['tidal-fist'], { hp: 200, might: 30, brand: 1 });
    expect([s.atk, forecast(s).lost, forecast(s).attacks]).toEqual([0, 0, false]);
    const told = nextAttack(s);
    s = end(s);
    expect([s.hp, s.brand]).toEqual([200, 1]);
    // It gathered strength, and the attack announced is the one that comes.
    const { intents } = ENEMIES['tide-acolyte']!, might = 30 + (intents[0]![2] as { grow: number }).grow;
    expect([s.might, s.atk]).toEqual([might, told]);
    expect(told).toBe(intents[1]![0] + might);
    const swarm = { ...fight('gull-swarm', ['tidal-fist']), turn: 3, atk: 0 };
    expect(resolve(swarm, swarm.hand[0]!).atk).toBe(0);
  });
  test('a fight saved with an older plan still keeps to the sign', () => {
    const s = fight('tide-acolyte', [], { atk: 22 });
    expect([forecast(s).lost, end(s).hp]).toEqual([0, s.hp]);
  });
  test('they are told as an event of their own, and an attack never is', () => {
    const steps = (s: Combat) => endTurn(s).map(x => x.e.t);
    expect(steps(fight('tide-acolyte', []))).toContain('rest');
    expect(steps(fight('tide-acolyte', []))).not.toContain('attack');
    expect(steps(fight('gull-swarm', []))).toContain('attack');
    expect(steps(fight('gull-swarm', []))).not.toContain('rest');
  });
  test('each does what its sign says: armour, an action less, Sea Grit, an element on you', () => {
    expect(end(fight('barnacle-knight', [])).armour).toBe(14);
    expect(end(fight('bell-warden', [])).left).toBe(3);
    const grit = end(fight('tithe-collector', []));
    expect([...grit.hand, ...grit.pile, ...grit.used].filter(c => c.id === 'grit').length).toBe(3);
    const lit = fight('squire-and-lamplighter', [], { turn: 2 });
    expect(end({ ...lit, atk: 16, guard: 0, other: { ...lit.other!, atk: 0 }, shield: 99 }).brand).toBe(1);
  });
  test('Freeze stops them too', () => {
    const s = end(fight('tide-acolyte', [], { frozen: true }));
    expect([s.might, end(fight('barnacle-knight', [], { frozen: true })).armour]).toEqual([fight('tide-acolyte', []).might, 0]);
  });
  test('Broken Oar takes 7 off the first attack, whichever turn it comes on, and only that one', () => {
    const run = (relics: string[]) => { let s = fight('tide-acolyte', [], { hp: 999 }, relics); return [0, 1, 2, 3].map(() => { const { atk } = s; s = end(s); return atk; }); };
    const [plain, oar] = [run([]), run(['broken-oar'])];
    expect(plain.map((a, i) => a - oar[i]!)).toEqual([0, 7, 0, 0]);
    expect(nextAttack(fight('tide-acolyte', [], {}, ['broken-oar']))).toBe(oar[1]);
  });
  test('every moment of a turn can be shown, also the one in which a boss changes', () => {
    for (const boss of ['lamprey-queen', 'drowned-bishop']) for (const turn of [1, 2, 3, 4]) {
      const steps = endTurn(fight(boss, ['tidal-fist'], { hp: 999, foe: 100, turn }));
      expect(steps.map(x => x.e.t)).toContain('second');
      for (const { s } of steps) for (const f of foes(s)) expect(() => [quiet(s, f), special(s, f), nextAttack(s, f), forecast(s)]).not.toThrow();
    }
  });
  test('a boss starts its second list from the top, also when the fight was saved before that was kept', () => {
    const s = end(fight('lamprey-queen', [], { hp: 999, turn: 3, atk: 30, foe: 100 }));
    expect([s.enemy, s.since, s.atk]).toEqual(['lamprey-queen-2', 4, 0]);
    const hit = end(s);
    expect(hit.atk).toBeGreaterThan(45);
    expect(() => end({ ...s, since: undefined })).not.toThrow();
  });
});
