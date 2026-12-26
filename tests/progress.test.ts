// What stays between runs: the pearl bars and what they open, goals, and the Lighthouse upgrades that change more than a number.
import { describe, expect, test } from 'vitest';
import { CARDS } from '../src/content/cards.ts';
import { GOALS } from '../src/content/goals.ts';
import { FIRST_HERO, HEROES } from '../src/content/heroes.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { RELICS } from '../src/content/relics.ts';
import { EVERYTHING, fromOneBar, NOTHING, ONE_BAR_COSTS, OWN, SHARED, type Open } from '../src/content/unlocks.ts';
import { endTurn, startCombat, type Combat, type Step } from '../src/core/combat.ts';
import { metInFight } from '../src/core/goals.ts';
import { bank, bar, goalText, bestText, newMeta, opened, openGoals, parseMeta, payout, pour } from '../src/core/meta.ts';
import * as R from '../src/core/run.ts';
import { playRun } from '../tools/bots.ts';

const over = (more: Partial<R.Run> = {}, stops = 5): R.Run => { const r = R.newRun('p', 1); return { ...r, path: r.map.slice(0, stops).map((row, i) => ({ row: i, col: row[0]!.col })), screen: { k: 'end', won: false }, ...more }; };
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0), total = sum([...OWN, ...SHARED.map(l => l.cost)]);
/** Everything a hero has open. */
const has = (open: Open, hero = FIRST_HERO) => { const shut = R.closed(open, hero); return R.closed(NOTHING, hero).filter(id => !shut.includes(id)); };

describe('the pearl bars', () => {
  test('open real cards and relics, each once', () => {
    for (const h of Object.values(HEROES)) {
      const all = [...OWN.map((_, i) => R.opens(h.id, true, i)), ...SHARED.map((_, i) => R.opens(h.id, false, i))], cards = all.flatMap(x => x.cards), relics = all.flatMap(x => x.relics);
      expect(h.unlocks.length, `${h.name}: one set of cards for each level`).toBe(OWN.length);
      for (const x of all) { expect(x.cards.length + x.relics.length).toBeGreaterThan(0); expect(x.cards.length + x.relics.length, 'as many as fit side by side').toBeLessThanOrEqual(3); }
      for (const id of cards) { expect(CARDS[id], id).toBeDefined(); expect(['starter', 'junk']).not.toContain(CARDS[id]!.rarity); }
      for (const id of relics) { expect(RELICS[id], id).toBeDefined(); expect(RELICS[id]!.boss).toBeFalsy(); }
      expect(new Set([...cards, ...relics]).size).toBe(cards.length + relics.length);
    }
  });
  test('the shared one never opens a card that belongs to a hero', () => {
    for (const id of SHARED.flatMap(l => l.cards ?? [])) expect(CARDS[id]!.hero, id).toBeUndefined();
  });
  test('ask more and more, and a pearl goes where the next level asks less', () => {
    for (const costs of [OWN, SHARED.map(l => l.cost)]) costs.forEach((c, i) => { if (i) expect(c).toBeGreaterThan(costs[i - 1]!); });
    const asked: number[] = [];
    for (let m = newMeta(), b = bar(m, FIRST_HERO); b.cost !== null; b = bar(m, FIRST_HERO)) { asked.push(b.cost); expect([b.level, b.into]).toEqual([asked.length - 1, 0]); m = pour(m, FIRST_HERO, b.cost); }
    expect(asked).toEqual([...OWN, ...SHARED.map(l => l.cost)].sort((x, y) => x - y));
  });
  test('know what is in them and what is left', () => {
    const at = (n: number) => bar(pour(newMeta(), FIRST_HERO, n), FIRST_HERO), first = SHARED[0]!.cost;
    expect(at(0)).toEqual({ level: 0, own: false, at: 0, into: 0, cost: first });
    expect(at(first - 1).level).toBe(0);
    expect(at(first + 3)).toEqual({ level: 1, own: true, at: 0, into: 3, cost: OWN[0] });
    expect(at(total + 40)).toMatchObject({ level: OWN.length + SHARED.length, cost: null });
    expect(opened(pour(newMeta(), FIRST_HERO, total), FIRST_HERO)).toEqual(EVERYTHING);
  });
  test('a new hero has cards of their own to open, however much is open already, and keeps what every hero shares', () => {
    const next = 'saint', full = pour(newMeta(), FIRST_HERO, total + 40), some = pour(newMeta(), FIRST_HERO, 60);
    for (const m of [full, some]) {
      expect(opened(m, next)).toEqual({ own: 0, shared: opened(m, FIRST_HERO).shared });
      expect(bar(m, next)).toMatchObject({ own: true, at: 0, into: 0, cost: OWN[0] });
      const then = pour(m, next, OWN[0]);
      expect([opened(then, next).own, opened(then, FIRST_HERO)]).toEqual([1, opened(m, FIRST_HERO)]);
    }
  });
  test('the first run with a hero always opens something', () => {
    const m = bank(newMeta(), over({}, 1));
    expect(bar(m, FIRST_HERO).level).toBeGreaterThan(0);
    expect(SHARED[0]!.cost).toBeLessThanOrEqual(R.FIRST_PEARLS);
    expect(payout(newMeta(), over({}, 1)).length - payout(m, over({}, 1)).length, 'the extra pearls come once').toBe(1);
    expect(payout(bank(newMeta(), over({}, 1), false), over({}, 1)).some(x => x.label.startsWith('First run'))).toBe(false);
  });
  test('nothing closed ever turns up in a run, and everything can once it is open', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 24; i++) for (const open of [NOTHING, { own: 1, shared: 3 }, EVERYTHING]) {
      const closed = R.closed(open, FIRST_HERO);
      playRun(`bar-${i}`, 'greedy', undefined, r => {
        const s = r.screen, here = [...r.deck.map(c => c.id), ...r.relics, ...(s.k === 'reward' ? [...s.cards.map(c => c.id), ...s.relics] : s.k === 'shop' ? [...s.cards.map(c => c.card.id), ...s.relics.map(x => x.id)] : [])];
        for (const id of here) { if (closed.includes(id)) throw new Error(`${id} at ${JSON.stringify(open)}`); if (open === EVERYTHING) seen.add(id); }
      }, {}, FIRST_HERO, open);
    }
    const all = R.closed(NOTHING, FIRST_HERO);
    expect(all.filter(id => seen.has(id)).length).toBeGreaterThan(all.length / 2);
  });
  test('the best run keeps its place now that acts are longer', () => {
    const was = (best: number) => { const { stops, ...old } = { ...newMeta(), runs: 3, best }; return parseMeta(JSON.stringify(old)); };
    // Third stop of act 1, its boss, third stop of act 2, never played.
    expect([3, 9, 12, 0].map(n => was(n).best)).toEqual([3, 16, 19, 0]);
    expect(bestText(was(9))).toBe('Best: act 1, stop 16');
    const again = parseMeta(JSON.stringify(was(12)));
    expect(again.best, 'only once').toBe(19);
  });
  test('spending never lowers them, and an older save starts from the pearls in hand', () => {
    const m = bank(newMeta(), over());
    expect([m.earned, m.told]).toEqual([m.pearls, m.pearls]);
    const { earned, told, own, heard, goals, bottle, ...old } = { ...newMeta(), pearls: 9, runs: 3 };
    expect(parseMeta(JSON.stringify(old))).toMatchObject({ pearls: 9, earned: 9, told: 9, goals: [], bottle: null });
    expect(parseMeta(JSON.stringify({ ...m, goals: ['nope', 'elite'], bottle: 'nope' }))).toMatchObject({ goals: ['elite'], bottle: null });
    expect(parseMeta(JSON.stringify({ ...m, own: { [FIRST_HERO]: 5, nobody: 9 } })).own).toEqual({ [FIRST_HERO]: 5 });
    expect(parseMeta(JSON.stringify(m)), 'a save of today comes back as it was').toEqual(m);
  });
  test('a save from when there was one bar loses nothing it had opened', () => {
    // What each level of that bar opened.
    const was = [['breaker', 'immolate'], ['gull-feather', 'choir-mask'], ['running-start', 'shackle-swing'], ['healing-spring', 'overcharge'], ['iron-keel', 'mirror-shard'], ['glacier-slam', 'cold-vigil'], ['last-link', 'open-road'], ['static-step', 'deep-current'], ['cork-charm', 'lead-coin'], ['tempest-kata', 'avalanche'], ['stormheart', 'bedrock']];
    for (let level = 0; level <= was.length; level++) {
      const { own, heard, ...old } = { ...newMeta(), runs: 5, played: { [FIRST_HERO]: 4 } }, told = sum(ONE_BAR_COSTS.slice(0, level)) + 3, m = parseMeta(JSON.stringify({ ...old, pearls: 2, earned: told + 6, told }));
      expect(has(opened(m, FIRST_HERO)), `level ${level}`).toEqual(expect.arrayContaining(was.slice(0, level).flat()));
      expect(opened(m, FIRST_HERO)).toEqual(fromOneBar(level));
      expect([m.pearls, m.earned - m.told, m.heard]).toEqual([2, 6, { [FIRST_HERO]: 8 }]);
    }
  });
  test('a run left behind pays at once, and the bar shows it after the next one', () => {
    const m = bank(newMeta(), over(), false);
    expect([m.told, m.earned]).toEqual([0, m.pearls]);
    expect(bank(m, over()).told).toBe(bank(m, over()).earned);
  });
});

describe('goals', () => {
  const foe = (over: Partial<Combat> = {}): Combat => ({ ...startCombat({ enemy: 'gull-swarm', hero: FIRST_HERO, hp: 60, maxHp: 60, deck: HEROES[FIRST_HERO]!.deck.map((id, uid) => ({ uid, id, up: false })), relics: [], seed: 3 }), ...over });
  test('are unique, short enough for their column, and pay once', () => {
    expect(new Set(GOALS.map(g => g.id)).size).toBe(GOALS.length);
    for (const h of Object.values(HEROES)) for (const g of GOALS) expect(goalText(g, h.id).length, goalText(g, h.id)).toBeLessThanOrEqual(39);
    const run = over({ feats: ['elite', 'finisher'] }), m = bank(newMeta(), run);
    expect(payout(newMeta(), run).filter(x => x.goal).length).toBe(2);
    expect(payout(m, run).filter(x => x.goal)).toEqual([]);
    expect(openGoals(m).map(g => g.id)).not.toContain('elite');
    expect(openGoals({ ...m, goals: GOALS.map(g => g.id) })).toEqual([]);
  });
  test('every one of them is met by somebody', () => {
    const met = new Set<string>();
    for (let i = 0; i < 60 && met.size < GOALS.length; i++) playRun(`goal-${i}`, i % 3 ? 'greedy' : 'planner').feats.forEach(g => met.add(g));
    expect(GOALS.map(g => g.id).filter(id => !met.has(id))).toEqual([]);
  });
  test('a fight counts as untouched only while no health was lost in it, healed or not', () => {
    const s = foe({ foe: 1 }), won: Step[] = [{ e: { t: 'dot', slot: 0, amount: 1 }, s: { ...s, foe: 0, over: 'win' } }];
    expect(metInFight(s, won, 0)).toContain('untouched');
    expect(metInFight(s, won, 3)).not.toContain('untouched');
    const run = { ...R.newRun('g', 1), screen: { k: 'combat' as const, combat: foe({ atk: 9, shield: 0, hp: 60 }) } }, steps = endTurn(run.screen.combat);
    const after = R.setCombat(run, steps.at(-1)!.s, steps);
    expect(after.tally.hurt).toBe(60 - after.hp);
    expect(after.tally.hurt).toBeGreaterThan(0);
    const last = { ...run, screen: { k: 'combat' as const, combat: foe({ atk: 9, shield: 0, hp: 1, lifelines: 0 }) } }, fatal = endTurn(last.screen.combat), dead = R.setCombat(last, fatal.at(-1)!.s, fatal);
    expect([fatal.at(-1)!.s.over !== null, dead.tally.turns], 'the last turn counts').toEqual([true, 1]);
  });
  test('100 damage counts from one card, all its hits together, and not from Break the Chain', () => {
    const s = foe({ foe: 500 }), card = (hurt: number) => metInFight(s, [{ s, e: { t: 'play', out: { hurt } } }] as unknown as Step[], 0);
    expect([card(99).includes('heavy'), card(100).includes('heavy')]).toEqual([false, true]);
    const chain = metInFight(s, [{ s, e: { t: 'finisher', hits: [{ slot: 0, amount: 120 }] } }] as unknown as Step[], 0);
    expect([chain.includes('finisher'), chain.includes('heavy')]).toEqual([true, false]);
  });
  test('a blocked attack of 20 counts, one that gets through does not', () => {
    const turn = (shield: number) => { const s = foe({ atk: 22, shield }); return metInFight(s, endTurn(s), 0); };
    expect([turn(30).includes('wall'), turn(10).includes('wall')]).toEqual([true, false]);
  });
});

describe('the Lighthouse', () => {
  test('every upgrade has a short text for each level, and its levels cost more and more', () => {
    for (const u of UPGRADES) u.levels.forEach((l, i) => { expect(l.text.length, l.text).toBeLessThanOrEqual(58); if (i) expect(l.cost).toBeGreaterThan(u.levels[i - 1]!.cost); });
  });
  test('Message in a Bottle: the kept card is in the deck, without its upgrade', () => {
    const run = R.newRun('b', 1, {}, FIRST_HERO, NOTHING, undefined, 'undertow');
    expect(run.deck.length).toBe(R.newRun('b', 1).deck.length + 1);
    expect(run.deck.at(-1)).toMatchObject({ id: 'undertow', up: false });
  });
  test('Beggar’s Bowl: gold for taking no card', () => {
    const at = (perks: Record<string, number>): R.Run => ({ ...R.newRun('b', 1, perks), screen: { k: 'reward', gold: 0, healed: 0, boss: false, relics: [], fresh: [], cards: [{ uid: 90, id: 'undertow', up: false }] } });
    expect(R.takeCard(at({ bowl: 1 }), null).gold - at({ bowl: 1 }).gold).toBe(15);
    expect(R.takeCard(at({}), null).gold).toBe(at({}).gold);
    expect(R.takeCard(at({ bowl: 1 }), 90).gold).toBe(at({ bowl: 1 }).gold);
  });
  test('Torn Page: the first removal is free, the second is not', () => {
    const shop: R.Run = { ...R.newRun('b', 1, { page: 1 }), gold: 0, screen: { k: 'shop', cards: [], relics: [], removed: false } }, asked = R.buyRemoval(shop), after = R.pickCard(asked, shop.deck[0]!.uid);
    expect([R.removePrice(shop), asked.screen.k, after.deck.length, after.gold]).toEqual([0, 'pick', shop.deck.length - 1, 0]);
    expect(R.removePrice(after)).toBe(R.removePrice({ ...R.newRun('b', 1), removals: 1 }));
  });
  test('Long Spade: a third relic to choose from at elites', () => {
    for (const [perks, n] of [[{}, 2], [{ spade: 1 }, 3]] as const) {
      const offered = new Set<number>();
      for (let i = 0; i < 12; i++) playRun(`spade-${i}`, 'greedy', undefined, r => { if (r.screen.k === 'reward' && !r.screen.boss && r.map[r.path.at(-1)!.row]!.find(x => x.col === r.path.at(-1)!.col)!.type === 'elite' && r.screen.relics.length) offered.add(r.screen.relics.length); }, perks);
      expect([...offered]).toEqual([n]);
    }
  });
  test('Spyglass: it points at stops of the map on screen', () => {
    const run = R.newRun('spy', 1), all = run.map.flat(), shown = R.reachable(run).flatMap(n => R.beyond(run, n));
    expect(shown.length).toBeGreaterThan(0);
    for (const w of shown) expect(all.includes(w.node)).toBe(true);
  });
  test('Spyglass: whoever it shows is really there', () => {
    let seen = 0;
    for (let i = 0; i < 25; i++) {
      let told: { row: number; col: number; fight: string }[] = [], before: R.Run | null = null;
      playRun(`spy-${i}`, 'greedy', undefined, r => {
        const here = r.path.at(-1);
        if (r.screen.k === 'combat' && r.screen.combat.turn === 1 && here) { const t = told.find(x => x.row === here.row && x.col === here.col); if (t) { seen++; expect(r.screen.combat.fight).toBe(t.fight); told = []; } }
        // Which way the bot goes is not known yet, so what every open stop shows is kept until the next map.
        if (r.screen.k === 'map') { const at = R.waiting(r).map(w => ({ row: w.node.row, col: w.node.col, fight: w.fight })); for (const t of told) { const w = at.find(x => x.row === t.row && x.col === t.col); if (w) { seen++; expect(w.fight).toBe(t.fight); } } told = []; }
        if (r.screen.k !== 'map' && here && !told.length && before?.screen.k === 'map') { const n = R.reachable(before).find(x => x.row === here.row && x.col === here.col); if (n) told = R.beyond(before, n).map(w => ({ row: w.node.row, col: w.node.col, fight: w.fight })); }
        before = r;
      });
    }
    expect(seen).toBeGreaterThan(40);
  });
});
