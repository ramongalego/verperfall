import { describe, expect, test } from 'vitest';
import { CARD_LIST, CARDS, stats } from '../src/content/cards.ts';
import { ALL } from '../src/content/elements.ts';
import { FIGHTS } from '../src/content/enemies.ts';
import { CAST, FIRST_HERO, HEROES } from '../src/content/heroes.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { RELICS } from '../src/content/relics.ts';
import { EVERYTHING, NOTHING } from '../src/content/unlocks.ts';
import { affordable, aim, endTurn, forecast, playCard, resolve, startCombat, unleash, type Combat } from '../src/core/combat.ts';
import { access, bank, memory, needs, newMeta, parseMeta } from '../src/core/meta.ts';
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
    expect(h.unlocks[0]!.some(id => h.elements.includes(CARDS[id]!.element)), 'the first set has a card the next run can hold').toBe(true);
  });
  test('is always offered one of its own cards, never another hero\'s or a locked one', () => {
    for (let i = 0; i < 10; i++) for (const n of [NOTHING, EVERYTHING]) playRun(`h${i}`, 'greedy', undefined, r => {
      const cards = r.screen.k === 'reward' && r.screen.cards.length ? r.screen.cards : r.screen.k === 'shop' && r.screen.cards.length === R.CHOICES ? r.screen.cards.map(c => c.card) : null;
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

describe('Exile: Chain', () => {
  const { links, damage } = HEROES.exile!.finisher;
  test('mixed reactions break a link, plain cards do not, and broken links raise later hits', () => {
    let s = fight(['tidal-fist', 'sky-talon', 'sky-talon', 'tidal-fist']);
    s = play(s); expect(s.meter).toBe(0);
    s = play(s); expect(s.meter).toBe(1);
    expect(hurt(s) - hurt({ ...s, meter: 0 })).toBe(1);
    // The third card is Resonance, a new reaction too.
    s = play(s); expect(s.meter).toBe(2);
  });
  test('the first Resonance of a turn breaks a link, later ones do not, until the reactions start over', () => {
    let s = play(fight(['tidal-fist', 'tidal-fist', 'absolution', 'tidal-fist'], { mark: 0 }));
    expect([s.meter, s.resonances]).toEqual([1, 1]);
    s = play(s); expect([s.meter, s.resonances]).toEqual([1, 2]);
    // The next turn, Break the Chain and Absolution each make it new again.
    expect(play({ ...end(s), mark: 0, hand: [card('tidal-fist')] }).meter).toBe(2);
    expect(play({ ...unleash({ ...s, meter: links }).at(-1)!.s, mark: 0 }, 1).meter).toBe(1);
    expect(play({ ...play({ ...s, mark: null }), mark: 0 }).meter).toBe(2);
    // On two enemies at once it still breaks one.
    const pair = startCombat({ enemy: 'salt-sisters', hero: 'exile', hp: 50, maxHp: 50, deck: [card('flood')], relics: [], seed: 5 });
    expect(play({ ...pair, foe: 900, mark: 0, other: { ...pair.other!, foe: 900, mark: 0 }, hand: [card('flood')] }).meter).toBe(1);
  });
  test('it raises hits, not cards without damage, and Vaporize doubles it', () => {
    expect(resolve(fight(['feather-fall'], { meter: 4 }), card('feather-fall')).damage).toBe(0);
    expect(hurt(fight(['tidal-fist'], { meter: 3, mark: 1 }))).toBe((6 + 3) * 2);
  });
  test('links stay broken from turn to turn, and there are no more than the finisher needs', () => {
    expect(end(fight([], { meter: 5 })).meter).toBe(5);
    expect(play(fight(['loose-chain'], { meter: links })).meter).toBe(links);
  });
  test('Open Road breaks one at the start of every turn', () => {
    const s = play(fight(['open-road'], { meter: 1, left: 9 }));
    expect([end(s).meter, end(end(s)).meter]).toEqual([s.meter + 1, s.meter + 2]);
    expect(end({ ...s, meter: links }).meter).toBe(links);
  });
  test('Haymaker spends all of them, then keeps what its own reaction breaks', () => {
    const s = fight(['haymaker'], { meter: 3 });
    expect([hurt(s), play(s).meter]).toEqual([hurt(fight(['haymaker'])) + 3 * (1 + stats({ id: 'haymaker', up: false }).spend!.damage!), 0]);
    expect(play({ ...s, mark: 3 }).meter).toBe(1);
  });
  test('Cold Shackles turns them into Block, once even against two', () => {
    const c = stats({ id: 'cold-shackles', up: false }), s = play(fight(['cold-shackles'], { meter: 2 }));
    expect([s.shield, s.meter]).toEqual([c.block + 2 * c.spend!.block!, 0]);
  });
  test('cards that break links do so once, and each different reaction of a sweep breaks one', () => {
    expect(play(fight(['loose-chain'])).meter).toBe(1);
    expect(play(fight(['running-start'])).meter).toBe(1);
    expect(play(fight(['running-start'], { played: [1] })).meter).toBe(0);
    const s = fight(['shackle-swing'], { mark: 0 }, 'exile', 'page-and-harpooner');
    expect(play({ ...s, mark: null }).meter).toBe(1);
    expect(play({ ...s, other: { ...s.other!, mark: 1 } }).meter).toBe(3);
  });
  test('spending on Haymaker and saving up for the finisher are both worth it', () => {
    // Two enemies favor the finisher, one that is nearly down favors the card.
    const each = stats({ id: 'haymaker', up: false }).spend!.damage! + 1;
    expect(links * each).toBeLessThan(damage);
    expect(links * each * 1.5).toBeGreaterThan(damage * 0.9);
  });
  test('the practice duel and heroes without it are untouched', () => {
    const s = fight(['tidal-fist'], { mark: 1 }, null);
    expect([s.hero, play(s).meter, hurt({ ...s, meter: 5 })]).toEqual([null, 0, 12]);
  });
  test('a fight saved when there were two meters goes on with the links', () => {
    const run = R.newRun('old', 4), s = fight([], { meter: 2 }), save = JSON.stringify({ ...run, screen: { k: 'combat', combat: { ...s, chain: 4 } } }), back = R.parseRun(save)!;
    expect(back.screen.k === 'combat' && [back.screen.combat.meter, 'chain' in back.screen.combat]).toEqual([4, false]);
  });
});

describe('choosing a hero', () => {
  const played = (...ids: string[]) => ({ ...newMeta(), played: Object.fromEntries(ids.map(id => [id, 1])) });
  test('the first can always be played, and every hero in the game has a place in the order', () => {
    expect(CAST[0]).toBe(FIRST_HERO);
    for (const id of Object.keys(HEROES)) expect(CAST).toContain(id);
    expect(access(newMeta(), FIRST_HERO)).toBe('open');
  });
  test('a battle won with one opens the next, and one that is not built yet never claims to be playable', () => {
    expect(CAST.map(id => access(newMeta(), id))).toEqual(['open', 'locked', 'locked', 'locked']);
    expect(CAST.map(id => access(played('exile'), id))).toEqual(['open', HEROES[CAST[1]!] ? 'open' : 'coming', 'locked', 'locked']);
  });
  test('the last one also needs a whole run won, with anyone', () => {
    const last = CAST.at(-1)!, all = played(...CAST.slice(0, -1));
    expect([needs(newMeta(), last), needs({ ...newMeta(), wins: 1 }, last), needs(all, last), needs({ ...all, wins: 1 }, last)]).toEqual(['battle', 'battle', 'win', null]);
    expect(CAST.slice(0, -1).map(id => needs(all, id))).toEqual([null, null, null]);
  });
  test('the health on the hero screen is the health the run starts with', () => {
    for (const id of Object.keys(HEROES)) for (const hide of [0, 1, 3]) {
      const perks = { hide }, run = R.newRun('r', 1, perks, id);
      expect([run.hp, run.maxHp]).toEqual([R.startHp(id, perks), R.startHp(id, perks)]);
    }
  });
  test('the steps that explain a hero are short, and true', () => {
    for (const h of Object.values(HEROES)) {
      for (const x of h.how) expect(x.text.length, x.text).toBeLessThanOrEqual(44);
      if (h.how.some(x => x.show === 'spend')) expect(CARD_LIST.filter(c => c.hero === h.id && c.spend?.damage).length, 'cards that spend the meter').toBeGreaterThan(1);
    }
  });
  test('three relics are on offer, the same for the same seed, and only one of those can be carried', () => {
    const all = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const offer = R.keepsakes(i, {}); offer.forEach(id => all.add(id));
      expect([new Set(offer).size, R.keepsakes(i, {})]).toEqual([3, offer]);
      for (const id of offer) { expect(RELICS[id]!.boss).toBeFalsy(); expect(R.newRun('r', i, {}, FIRST_HERO, NOTHING, id).relics).toEqual([id]); }
      expect(R.keepsakes(i, { casket: 1 }).slice(0, 3), 'the Saint’s Casket adds one').toEqual(offer);
      expect(new Set(R.keepsakes(i, { casket: 1 })).size).toBe(4);
    }
    expect(all.size).toBeGreaterThan(8);
    const other = Object.keys(RELICS).find(id => !R.keepsakes(1).includes(id))!;
    expect(R.newRun('r', 1, {}, FIRST_HERO, NOTHING, other).relics).toEqual([]);
    const charm = Array.from({ length: 200 }, (_, i) => i).find(i => R.keepsakes(i, FULL, EVERYTHING).includes('cork-charm'))!;
    expect(R.newRun('r', charm, FULL, FIRST_HERO, EVERYTHING, 'cork-charm').lifelines - R.newRun('r', charm, FULL).lifelines).toBe(1);
  });
  test('the relic does not change the rest of the run', () => {
    const [a, b] = R.keepsakes(9).map(id => R.newRun('r', 9, {}, FIRST_HERO, NOTHING, id)) as [R.Run, R.Run, R.Run];
    expect({ ...a, relics: [], lifelines: 0 }).toEqual({ ...b, relics: [], lifelines: 0 });
    expect(a.screen).toEqual({ k: 'map' });
  });
  test('a run saved while its first relic was being chosen is let go', () => {
    expect(R.parseRun(JSON.stringify({ ...R.newRun('x', 1), screen: { k: 'keepsake', relics: ['tide-pearl'] } }))).toBeNull();
  });
});

describe('older saves', () => {
  test('a run counts toward the next hero once a battle is won, lost or walked away from', () => {
    const over = (fights: number, won = false) => { const r = R.newRun('u', 1); return { ...r, tally: { ...r.tally, fights }, screen: { k: 'end' as const, won } }; };
    expect([over(0), over(1), over(0, true)].map(r => bank(newMeta(), r).played)).toEqual([{}, { exile: 1 }, { exile: 1 }]);
    expect(bank(newMeta(), over(1), false).played).toEqual({ exile: 1 });
  });
  test('progress and runs from before there were heroes become the Exile\'s', () => {
    const { played, ...old } = { ...newMeta(), runs: 2, pearls: 7 };
    expect(parseMeta(JSON.stringify(old))).toMatchObject({ runs: 2, pearls: 7, played: { exile: 2 } });
    const run = R.travel({ ...R.newRun('m', 3), screen: { k: 'map' } }, 0, R.newRun('m', 3).map[0]![0]!.col), save = JSON.parse(JSON.stringify(run));
    save.v = 3; delete save.hero; delete save.open; delete save.feats; delete save.tally.hurt; delete save.screen.combat.hero; delete save.screen.combat.meter;
    expect(R.parseRun(JSON.stringify(save))).toEqual(run);
  });
  test('a run saved while there was one pearl bar keeps what that had opened', () => {
    const { open, ...rest } = R.newRun('m', 3), at = (level: number) => R.parseRun(JSON.stringify({ ...rest, v: 5, level }))!.open;
    // Levels added since then are still to be earned.
    expect([at(0), at(3), at(11)]).toEqual([NOTHING, { own: 2, shared: 2 }, { own: 3, shared: 8 }]);
  });
  test('memories go on from run to run, and a run without a rest skips none', () => {
    const run = R.newRun('m', 3), row = run.map.findIndex(x => x.some(n => n.type === 'rest')), col = run.map[row]!.find(n => n.type === 'rest')!.col;
    const there = { ...run, path: [{ row, col }] }, short = { ...run, tally: { ...run.tally, fights: 1 }, screen: { k: 'end' as const, won: false } }, all = HEROES[run.hero]!.memories;
    let m = newMeta();
    expect(memory(m, there)).toBe(all[0]);
    m = bank(m, short); expect(memory(m, there)).toBe(all[0]);
    m = bank(m, { ...short, path: there.path }); expect(memory(m, there)).toBe(all[1]);
  });
  test('a run from an unknown hero is refused', () => expect(R.parseRun(JSON.stringify({ ...R.newRun('x', 1), hero: 'nobody' }))).toBeNull());
});
