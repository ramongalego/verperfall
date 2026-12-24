import { FIGHTS } from '../src/content/enemies.ts';
import { expect, test } from 'vitest';
import { makeMap, ROWS, type MapNode } from '../src/core/map.ts';
import * as R from '../src/core/run.ts';
import { hash } from '../src/core/rng.ts';
import { bank, buy, newMeta, parseMeta } from '../src/core/meta.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { stats } from '../src/content/cards.ts';
import { playRun } from '../tools/bots.ts';

const FULL = Object.fromEntries(UPGRADES.map(u => [u.id, u.levels.length]));

test('1,000 maps: connected, uncrossed, and every one has an elite, a merchant and two events', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const map = makeMap({ s: seed }), all = map.flat();
    const count = (t: MapNode['type']) => all.filter(n => n.type === t).length;
    expect(map.length).toBe(ROWS + 1);
    expect(count('elite')).toBeGreaterThan(0);
    expect(count('event')).toBeGreaterThan(1);
    expect(count('shop')).toBeGreaterThan(0);
    expect(count('boss')).toBe(1);
    expect(map[0]!.length).toBeGreaterThan(1);
    map[0]!.forEach(n => expect(n.type).toBe('fight'));
    map[ROWS - 1]!.forEach(n => expect(n.type).toBe('rest'));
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
      const offered = r.screen.k === 'reward' ? r.screen.cards : null;
      if (offered) { expect(offered.length).toBe(4); expect(new Set(offered.map(c => c.id)).size).toBe(4); offered.forEach(c => expect(R.openElements(r)).toContain(stats(c).element)); }
    }, i % 2 ? FULL : {});
    if (end.screen.k === 'end' && end.screen.won) won++;
  }
  expect(won).toBeGreaterThan(0);
  expect([...screens].sort()).toEqual(['combat', 'event', 'keepsake', 'map', 'pick', 'rest', 'reward', 'shop']);
});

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
  expect(m.pearls).toBe(R.pearls(lost).reduce((n, x) => n + x.amount, 0));
  expect(buy({ ...m, pearls: 9 }, 'hide').levels).toEqual({});
  expect(buy({ ...m, pearls: 25 }, 'hide')).toMatchObject({ pearls: 15, levels: { hide: 1 } });
  let all = { ...newMeta(), pearls: 99999 };
  for (let i = 0; i < 60; i++) for (const u of UPGRADES) all = buy(all, u.id);
  expect(all.levels).toEqual(FULL);
  expect(parseMeta(JSON.stringify(all))).toEqual(all);
  for (const bad of [null, '', '{', 'null', '{"v":1,"pearls":-4}']) expect(parseMeta(bad)).toEqual(newMeta());
  expect(R.newRun('a', 1, FULL).maxHp).toBe(R.newRun('a', 1).maxHp + 20);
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
