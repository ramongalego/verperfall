import { EASIER, ENEMIES, FIGHTS } from '../src/content/enemies.ts';
import { EVENTS, EVENT_IDS } from '../src/content/events.ts';
import { HEROES } from '../src/content/heroes.ts';
import { describe, expect, test } from 'vitest';
import { CHESTS, makeMap, ROWS, type MapNode } from '../src/core/map.ts';
import * as R from '../src/core/run.ts';
import { hash } from '../src/core/rng.ts';
import { bank, buy, newMeta, parseMeta } from '../src/core/meta.ts';
import { GOALS } from '../src/content/goals.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { stats } from '../src/content/cards.ts';
import { RELICS } from '../src/content/relics.ts';
import { playRun } from '../tools/bots.ts';

const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const FULL = Object.fromEntries(UPGRADES.map(u => [u.id, u.levels.length]));

test('1,000 maps: connected, uncrossed, with elites, two events, a chest halfway, and a merchant and a rest within reach', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const map = makeMap({ s: seed }), all = map.flat();
    const count = (t: MapNode['type']) => all.filter(n => n.type === t).length;
    expect(map.length).toBe(ROWS + 1);
    expect(count('elite')).toBeGreaterThan(2);
    all.forEach(n => expect(n.type === 'chest').toBe(n.row === CHESTS));
    expect(count('event')).toBeGreaterThan(1);
    expect(count('shop')).toBeGreaterThan(0);
    expect(count('boss')).toBe(1);
    expect(map[0]!.length).toBeGreaterThan(1);
    map[0]!.forEach(n => expect(n.type).toBe('fight'));
    // A real choice within two steps, whatever the start.
    map[0]!.forEach(n => expect(n.next.length > 1 || map[1]!.find(x => x.col === n.next[0])!.next.length > 1).toBe(true));
    const shops = (n: MapNode): boolean => n.type === 'shop' || n.next.some(c => shops(map[n.row + 1]!.find(x => x.col === c)!));
    // Even past the chest a merchant can still be reached, when there is gold to spend.
    span(0, CHESTS).forEach(row => map[row]!.forEach(n => expect(shops(n)).toBe(true)));
    map[ROWS - 1]!.forEach(n => expect(n.type).toBe('rest'));
    // And a rest in each half, besides the last one.
    const rests = (n: MapNode, last: number): boolean => n.row <= last && (n.type === 'rest' || n.next.some(c => rests(map[n.row + 1]!.find(x => x.col === c)!, last)));
    for (const [row, last] of [[4, CHESTS - 1], [CHESTS + 1, ROWS - 3]] as const) map[row]!.forEach(n => expect(rests(n, last)).toBe(true));
    for (const n of all) {
      if (n.type !== 'boss') expect(n.next.length).toBeGreaterThan(0);
      for (const c of n.next) {
        const to = map[n.row + 1]!.find(x => x.col === c)!;
        expect(to).toBeDefined();
        if (n.type !== 'fight' && n.row < ROWS - 2) expect(to.type).not.toBe(n.type);
        if (n.row < ROWS - 1) for (const o of map[n.row]!) if (o.col > n.col) o.next.forEach(d => expect(d).toBeGreaterThanOrEqual(c));
      }
      if (n.row) expect(map[n.row - 1]!.some(p => p.next.includes(n.col))).toBe(true);
    }
  }
});

test('act 1 elites and bosses have a little more health, and its normal fights do not', () => {
  const into = (type: 'fight' | 'elite' | 'boss') => {
    const r = structuredClone(R.newRun('edge', 3, {}));
    for (let i = 0; i < 3; i++) { const { row, col } = R.reachable(r)[0]!; r.path.push({ row, col }); }
    const { row, col } = R.reachable(r)[0]!; r.map[row]!.find(n => n.col === col)!.type = type;
    const { screen } = R.travel(r, row, col); if (screen.k !== 'combat') throw new Error('no fight');
    return screen.combat.foeMax / ENEMIES[screen.combat.enemy]!.hp;
  };
  for (const type of ['elite', 'boss'] as const) expect(into(type)).toBeCloseTo(R.ACT_1_EDGE, 2);
  expect(into('fight')).toBeCloseTo(1 + 3 * 6 / (ROWS - 2) * 0.04, 2);
});

test('the second and third fight of a run come from the easier group, and the Spyglass knows it', () => {
  const met = new Set<string>();
  for (let i = 0; i < 60; i++) {
    let r = R.newRun(`easy-${i}`, hash(`easy-${i}`), {}), fights = 0;
    for (let stop = 0; stop < 7 && fights < 5; stop++) {
      const here = R.waiting(r), to = here.find(w => w.node.type === 'fight') ?? { node: R.reachable(r)[0]!, fight: '' }, next = R.beyond(r, to.node);
      for (const w of here) if (w.node.type === 'fight') { if (fights === 1 || fights === 2) expect(EASIER).toContain(w.fight); else if (fights) met.add(w.fight); }
      r = { ...R.travel(r, to.node.row, to.node.col), screen: { k: 'map' } };
      if (to.node.type === 'fight') fights++;
      if (next.length) expect(R.waiting(r)).toEqual(next);
    }
  }
  // From the fourth on, anyone may come.
  expect([...met].some(id => !EASIER.includes(id))).toBe(true);
  for (const id of EASIER) expect(FIGHTS[id]).toMatchObject({ act: 0, kind: 'normal' });
});

test('act 1 hits harder after the chest, without more health', () => {
  const into = (row: number, enemy: string) => { const r = R.newRun('late', 9), map = structuredClone(r.map), node = map[row]!.find(n => map[row - 1]!.some(p => p.next.includes(n.col)))!, from = map[row - 1]!.find(p => p.next.includes(node.col))!; node.type = 'fight'; delete node.tide;
    const at = { ...r, map, path: [...Array(row)].map((_, i) => ({ row: i, col: i === row - 1 ? from.col : map[i]![0]!.col })), bag: { ...r.bag, fight: [enemy, ...r.bag.fight.filter(x => x !== enemy)] } }, s = R.travel(at, row, node.col).screen; if (s.k !== 'combat') throw new Error('no fight'); return s.combat; };
  const far = (row: number) => row * 6 / (ROWS - 2);
  for (const [row, more] of [[CHESTS - 1, 0], [CHESTS + 1, R.LATE_EDGE]] as const) {
    const one = into(row, 'funeral-horse'), two = into(row, 'page-and-harpooner');
    expect(one.might).toBe(Math.floor(far(row) / 3) + more);
    expect([two.might, two.other!.might]).toEqual([one.might, one.might].map(m => m - more + Math.round(more / 2)));
    expect(one.foeMax / ENEMIES['funeral-horse']!.hp).toBeCloseTo(1 + far(row) * 0.04, 2);
  }
});

test('only the first enemy of a run has less health than usual', () => {
  for (let i = 0; i < 30; i++) {
    let r = R.newRun(`first-${i}`, hash(`first-${i}`), {});
    const share = (x: R.Run) => { if (x.screen.k !== 'combat') throw new Error('no fight'); const c = x.screen.combat; return c.foeMax / ENEMIES[c.enemy]!.hp; };
    const fight = R.travel(r, 0, R.reachable(r)[0]!.col);
    expect(share(fight)).toBeCloseTo(R.FIRST_FIGHT, 1);
    if (fight.screen.k !== 'combat') throw new Error('no fight');
    expect(fight.screen.combat.other).toBeNull();
    const next = { ...fight, screen: { k: 'map' as const } }, second = R.reachable(next).find(n => n.type === 'fight');
    if (second) expect(share(R.travel(next, second.row, second.col))).toBeGreaterThanOrEqual(1);
  }
});

test('a chest gives gold and one of two relics, then the way goes on', () => {
  const at = (more: Partial<R.Run> = {}) => { const r = structuredClone({ ...R.newRun('chest', 3), ...more }), n = r.map[CHESTS]![0]!, from = r.map[CHESTS - 1]!.find(x => x.next.includes(n.col))!; r.path = [{ row: from.row, col: from.col }]; return { r, open: R.travel(r, n.row, n.col) }; };
  const { r, open } = at();
  if (open.screen.k !== 'reward') throw new Error('no chest');
  expect([open.screen.relics.length, open.screen.cards.length, open.gold - r.gold]).toEqual([2, 0, open.screen.gold]);
  const after = R.takeRelic(open, open.screen.relics[1]!);
  expect([after.screen.k, after.relics.at(-1), after.path.length]).toEqual(['map', open.screen.relics[1], 2]);
  const none = at({ relics: Object.keys(RELICS) });
  expect([none.open.screen.k, none.open.gold - none.r.gold > open.gold - r.gold]).toEqual(['map', true]);
});

test('a run saved on the older, shorter map can still be finished', () => {
  const r = structuredClone(R.newRun('old', 5));
  r.map = [...r.map.slice(0, 7), r.map[14]!.map(n => ({ ...n, row: 7 })), [{ ...r.map[15]![0]!, row: 8 }]];
  r.path = [{ row: 7, col: r.map[7]![0]!.col }];
  const back = R.parseRun(JSON.stringify(r))!;
  expect(R.depth(back)).toBe('1 / 9');
  expect(R.travel(back, 8, 2).screen.k).toBe('combat');
});

// Takes about three seconds, so a busy computer needs more than the usual five.
test('whole runs finish, and survive being saved and reloaded at every step', () => {
  let won = 0, screens = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const end = playRun(`t${i}`, i % 4 === 1 ? 'planner' : i % 2 ? 'greedy' : 'random', undefined, r => {
      screens.add(r.screen.k);
      expect(R.parseRun(JSON.stringify(r))).toEqual(r);
      expect(r.hp).toBeLessThanOrEqual(r.maxHp);
      expect(new Set(r.deck.map(c => c.uid)).size).toBe(r.deck.length);
      if (r.screen.k === 'combat') {
        const c = r.screen.combat;
        expect(c.hand.length + c.pile.length + c.used.length + c.gone.length).toBe(r.deck.length + c.gritted);
      }
      expect(r.gold).toBeGreaterThanOrEqual(0);
      const offered = r.screen.k === 'reward' && r.screen.cards.length ? r.screen.cards : null;
      if (offered) { expect(offered.length).toBe(4); expect(new Set(offered.map(c => c.id)).size).toBe(4); offered.forEach(c => expect(R.openElements(r)).toContain(stats(c).element)); }
    }, i % 2 ? FULL : {});
    if (end.screen.k === 'end' && end.screen.won) won++;
  }
  expect(won).toBeGreaterThan(0);
  expect([...screens].sort()).toEqual(['combat', 'event', 'map', 'pick', 'rest', 'reward', 'shop']);
}, 20_000);

test('the same seed gives the same run', () => {
  expect(playRun('same', 'greedy')).toEqual(playRun('same', 'greedy'));
  expect(R.newRun('a', hash('a')).map).not.toEqual(R.newRun('b', hash('b')).map);
});

test('runs differ from each other', () => {
  const runs = Array.from({ length: 60 }, (_, i) => playRun(`v${i}`, 'greedy', undefined, undefined, FULL));
  const kinds = (f: (r: R.Run) => unknown) => new Set(runs.map(r => JSON.stringify(f(r)))).size;
  expect(kinds(r => r.bosses)).toBe(4);
  // Three are the hero's own, so the other three can join in six orders.
  expect(kinds(r => r.elements)).toBe(6);
  expect(kinds(r => r.deck.map(c => c.id).sort())).toBe(60);
  expect(kinds(r => r.map.map(row => row.map(n => [n.type, n.next])))).toBe(60);
});

test('elements arrive slowly: three at first, all six by act three', () => {
  const run = R.newRun('e', 9);
  expect(R.openElements(run).length).toBe(3);
  expect(R.openElements({ ...run, path: Array(5).fill({ row: 0, col: 0 }) }).length).toBe(4);
  expect([1, 2].map(act => R.openElements({ ...run, act }).length)).toEqual([5, 6]);
});

test('the merchant charges once, and backing out of a removal is free', () => {
  let run: R.Run = { ...R.newRun('s', 4), gold: 500, screen: { k: 'map' } };
  const shop = run.map.flat().find(n => n.type === 'shop')!, before = run.map[shop.row - 1]!.find(n => n.next.includes(shop.col))!;
  run = R.travel({ ...run, path: [{ row: before.row, col: before.col }] }, shop.row, shop.col);
  if (run.screen.k !== 'shop') throw new Error('no shop');
  const item = run.screen.cards[0]!;
  let next = R.buyCard(run, item.card.uid);
  expect([next.gold, next.deck.length]).toEqual([500 - item.price, 11]);
  expect(R.buyCard(next, item.card.uid)).toEqual(next);
  expect(R.cancelPick(R.buyRemoval(next))).toEqual(next);
  const cost = R.removePrice(next);
  next = R.pickCard(R.buyRemoval(next), next.deck[0]!.uid);
  expect([next.gold, next.deck.length, next.screen.k, R.canRemove(next)]).toEqual([500 - item.price - cost, 10, 'shop', false]);
  expect(R.buyCard({ ...run, gold: 0 }, item.card.uid).deck.length).toBe(10);
});

test('pearls: earned by runs, spent on levels, safe when damaged', () => {
  const lost = playRun('p', 'random'), m = bank(newMeta(), lost);
  expect(m.runs).toBe(1);
  const stops = R.pearls(lost).reduce((n, x) => n + x.amount, 0), goals = GOALS.filter(g => lost.feats.includes(g.id)).reduce((n, g) => n + g.pearls, 0);
  expect(m.pearls).toBe(Math.max(R.FIRST_PEARLS, stops) + goals);
  expect(bank(m, lost).pearls - m.pearls, 'a goal pays once').toBe(stops);
  expect(buy({ ...m, pearls: 9 }, 'hide').levels).toEqual({});
  expect(buy({ ...m, pearls: 25 }, 'hide')).toMatchObject({ pearls: 13, levels: { hide: 1 } });
  let all = { ...newMeta(), pearls: 99999 };
  for (let i = 0; i < 60; i++) for (const u of UPGRADES) all = buy(all, u.id);
  expect(all.levels).toEqual(FULL);
  expect(parseMeta(JSON.stringify(all))).toEqual(all);
  for (const bad of [null, '', '{', 'null', '{"v":1,"pearls":-4}']) expect(parseMeta(bad)).toEqual(newMeta());
  expect(R.newRun('a', 1, FULL).maxHp).toBe(R.newRun('a', 1).maxHp + 12);
});

test('damaged saves are refused', () => {
  const good = R.newRun('x', 1);
  for (const bad of [null, '', '{', '{}', 'null', JSON.stringify({ ...good, v: 0 }), JSON.stringify({ ...good, deck: [{ uid: 1, id: 'nope', up: false }] }), JSON.stringify({ ...good, relics: ['nope'] })])
    expect(R.parseRun(bad)).toBeNull();
});

test('the first fight of a run is always a single enemy, and pairs do turn up later', () => {
  let pairs = 0;
  for (let i = 0; i < 40; i++) {
    let first = true;
    playRun(`pair-${i}`, 'random', (_id, _before, s) => { const two = FIGHTS[s.fight]!.enemies.length > 1; if (first) expect(two).toBe(false); else if (two) pairs++; first = false; });
  }
  expect(pairs).toBeGreaterThan(5);
});

/** A run standing at an event, with everything a choice could ask for. */
const atEvent = (id: string, more: Partial<R.Run> = {}): R.Run => {
  const run = R.newRun(`event-${id}`, hash(id)), row = run.map.findIndex(r => r.some(n => n.type === 'event')), col = run.map[row]!.find(n => n.type === 'event')!.col;
  return { ...run, gold: 200, path: [...run.map.slice(0, row).map((r, i) => ({ row: i, col: r[0]!.col })), { row, col }], screen: { k: 'event', id, done: null, gained: null }, ...more };
};
/** Takes a choice and any cards it asks for, up to the line that says how it went. */
const choose = (run: R.Run, i: number) => { let r = R.chooseEvent(run, i); while (r.screen.k === 'pick') r = R.pickCard(r, R.pickable(r, r.screen.mode)[0]!.uid); return r; };
const win = (run: R.Run) => { if (run.screen.k !== 'combat') throw new Error(run.screen.k); return R.finishCombat(R.setCombat(run, { ...run.screen.combat, over: 'win' })); };

describe('events', () => {
  test('every choice does what it says and leads on', () => {
    for (const id of EVENT_IDS) EVENTS[id]!.choices.forEach((c, i) => {
      const run = atEvent(id), said = `${id}: ${c.label}`, done = choose(run, i), next = R.leaveEvent(done);
      expect(done.screen, said).toMatchObject({ k: 'event', id, done: i });
      expect(done.gold - run.gold, said).toBe(c.gold ?? 0);
      expect(done.deck.filter(x => x.id === 'grit').length, said).toBe(c.grit ?? 0);
      expect(done.relics.length, said).toBe(c.relic ? 1 : 0);
      expect(done.deck.filter(x => x.up).length, said).toBe(c.pick === 'upgrade' ? c.times ?? 1 : 0);
      if (c.pick === 'remove') expect(done.deck.length, said).toBe(run.deck.length - (c.times ?? 1));
      expect(next.screen.k, said).toBe(c.fight ? 'combat' : c.cards ? 'reward' : 'map');
      expect(R.parseRun(JSON.stringify(next)), said).toEqual(next);
    });
  });
  test('the words next to a choice name everything it costs and gives', () => {
    for (const id of EVENT_IDS) for (const c of EVENTS[id]!.choices) {
      const parts = [c.hp && `${c.hp > 0 ? 'Heal' : 'Lose'} ${Math.abs(c.hp)} HP`, c.maxHp && `${c.maxHp > 0 ? 'Gain' : 'Lose'} ${Math.abs(c.maxHp)} max HP`, c.gold && `${c.gold > 0 ? 'Gain' : 'Lose'} ${Math.abs(c.gold)} gold`,
        c.grit && `Add ${c.grit} Sea Grit`, (c.relic || c.fight) && 'relic', c.times && `${c.times} cards`, c.cards && '1 of 4', (c.rare || c.cards === 'rare') && 'rare card'].filter(Boolean) as string[];
      parts.forEach(p => expect(c.detail, `${id}: ${c.label}`).toContain(p));
    }
  });
  test('a fight from an event guards two relics to choose from, and an elite counts as one', () => {
    const at = (id: string) => EVENTS[id]!.choices.findIndex(c => c.fight), normal = win(R.leaveEvent(choose(atEvent('lit-wreck'), at('lit-wreck')))), elite = win(R.leaveEvent(choose(atEvent('buried-bell'), at('buried-bell'))));
    for (const r of [normal, elite]) expect(r.screen.k === 'reward' && [r.screen.relics.length, r.screen.cards.length]).toEqual([2, 4]);
    expect([normal.tally.elites, elite.tally.elites]).toEqual([0, 1]);
  });
  test('rare choices hold four rare cards when enough are unlocked', () => {
    const r = R.leaveEvent(choose(atEvent('buried-bell', { perks: FULL }), 1));
    expect(r.screen.k === 'reward' && r.screen.cards.map(c => stats(c).rarity)).toEqual(['rare', 'rare', 'rare', 'rare']);
  });
  test('Sea Grit in the deck can be removed or traded, never upgraded or copied', () => {
    const run = choose(atEvent('salt-confessor'), 1), has = (m: 'upgrade' | 'remove' | 'transform' | 'copy') => R.pickable(run, m).some(c => c.id === 'grit');
    expect([has('upgrade'), has('copy'), has('remove'), has('transform')]).toEqual([false, false, true, true]);
  });
  test('an event from one hero’s past belongs to a hero who exists', () => {
    for (const id of EVENT_IDS) if (EVENTS[id]!.hero) expect(HEROES[EVENTS[id]!.hero!], id).toBeDefined();
  });
  test('an act keeps its own events to itself, and they do turn up', () => {
    const seen = [new Set<string>(), new Set<string>(), new Set<string>()];
    for (let i = 0; i < 80; i++) playRun(`events-${i}`, 'greedy', undefined, r => { if (r.screen.k === 'event') seen[r.act]!.add(r.screen.id); }, FULL);
    seen.forEach((ids, act) => ids.forEach(id => expect([undefined, act]).toContain(EVENTS[id]!.act)));
    for (const id of EVENT_IDS) if (EVENTS[id]!.act !== undefined) expect(seen[EVENTS[id]!.act!]!.has(id), id).toBe(true);
  });
});

describe('who waits ahead', () => {
  /** Walks a run along the map, winning every fight, and hands each map screen to `look`. */
  const walk = (seed: string, look: (run: R.Run) => void) => playRun(seed, 'greedy', undefined, r => { if (r.screen.k === 'map') look(r); });
  test('the enemy shown at a stop is the one you fight there', () => {
    let forks = 0;
    for (let i = 0; i < 25; i++) walk(`w${i}`, run => {
      const seen = R.waiting(run);
      if (seen.length > 1) { forks++; expect(new Set(seen.map(w => w.fight)).size).toBe(seen.length); }
      for (const n of R.reachable(run)) if (['fight', 'elite', 'boss'].includes(n.type)) {
        const there = R.travel(run, n.row, n.col);
        expect(there.screen.k === 'combat' && there.screen.combat.fight).toBe(seen.find(w => w.node === n)!.fight);
      }
    });
    expect(forks).toBeGreaterThan(25);
  });
  test('looking changes nothing, and enemies you walk past come back later rather than at the next fork', () => {
    for (let i = 0; i < 40; i++) {
      let run = R.newRun(`p${i}`, hash(`p${i}`));
      const before = JSON.stringify(run), seen = R.waiting(run);
      expect(JSON.stringify(run)).toBe(before);
      const [first, ...passed] = seen, there = R.travel(run, first!.node.row, first!.node.col);
      expect(there.bag.fight.slice(0, 2).filter(id => passed.some(w => w.fight === id))).toEqual([]);
      expect(seen.every(w => FIGHTS[w.fight]!.enemies.length === 1)).toBe(true);
    }
  });
});

describe('paying the sea', () => {
  const at = (more: Partial<R.Run>): R.Run => ({ ...R.newRun('sea', 7), screen: { k: 'rest' }, hp: 20, gold: 100, ...more });
  test('costs gold, heals, and then upgrades a card with no way back', () => {
    const run = at({}), paid = R.rest(run, 'both');
    expect([paid.gold, paid.hp]).toEqual([100 - R.STAY, 20 + R.restHeal(run)]);
    expect(paid.screen).toEqual({ k: 'pick', mode: 'upgrade', then: { k: 'map' }, back: null });
    const done = R.pickCard(paid, R.pickable(paid, 'upgrade')[0]!.uid);
    expect([done.screen.k, done.deck.filter(c => c.up).length]).toEqual(['map', run.deck.filter(c => c.up).length + 1]);
  });
  test('needs the gold and something to upgrade', () => {
    expect(R.rest(at({ gold: R.STAY - 1 }), 'both').screen.k).toBe('rest');
    const all = at({}); expect(R.rest({ ...all, deck: all.deck.map(c => ({ ...c, up: true })) }, 'both').gold).toBe(100);
  });
});
