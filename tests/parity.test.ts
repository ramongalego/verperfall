// Runs the prototype's own, unmodified script next to the new rules and compares every step.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { endTurn, forecast, playCard, resolve, startDuel, toggleKeep, type Combat } from '../src/core/combat.ts';
import { rand } from '../src/core/rng.ts';
import { CARD_LIST } from '../src/content/cards.ts';

/** Stands in for the browser: any property, call or `new` just returns another stand-in. */
function stub(): any {
  const f: any = function () {};
  return new Proxy(f, {
    get: (t, p) => p === Symbol.toPrimitive ? () => 0 : p === Symbol.iterator ? function* () {} : p === 'then' ? undefined
      : p in t && Object.getOwnPropertyDescriptor(t, p)?.configurable === false ? t[p] : (t[`$${String(p)}`] ??= stub()),
    set: (t, p, v) => { t[`$${String(p)}`] = v; return true; },
    apply: () => stub(), construct: () => stub(),
  });
}

const source = readFileSync(new URL('./fixtures/prototype.js.txt', import.meta.url), 'utf8');
function prototype(seed: number) {
  const rng = { s: seed }, math = Object.create(Math, { random: { value: () => rand(rng) } });
  class Img { src = ''; decode() { return new Promise(() => {}); } }
  const make = new Function('document', 'window', 'Math', 'Image', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'matchMedia', 'navigator', 'performance', 'devicePixelRatio', 'AudioContext',
    `${source}
    muted = true; ready = true; pose = () => {}; moveEffect = () => {}; reset();
    return { play, end, retain, result, forecast,
      get busy() { return busy }, get kept() { return kept },
      get state() { return { hp, foe, shield, armour, mark, turn, left, atk, guard, frozen, burn, magma, hand, pile, used, over } } };`);
  return make(stub(), stub(), math, Img, (fn: () => void) => { queueMicrotask(fn); return 0; }, () => {}, () => 0, () => ({ matches: true, addEventListener() {} }), stub(), { now: () => 0 }, 1, stub());
}

const id = (c: { id: string }) => CARD_LIST.findIndex(d => d.id === c.id);
const view = (s: Combat) => ({
  hp: s.hp, foe: s.foe, shield: s.shield, armour: s.armour, mark: s.mark, turn: s.turn, left: s.left, atk: s.atk, guard: s.guard,
  frozen: s.frozen, burn: s.burn, magma: s.magma, hand: s.hand.map(id), pile: s.pile.map(id), used: s.used.map(id), over: s.over !== null,
});

test('300 random fights match the prototype after every single action', async () => {
  let compared = 0;
  const ends = new Set<string>(), seen = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const old = prototype(seed), dice = { s: seed * 7919 };
    // Some seeds barely play cards, so losses are covered too.
    const lazy = seed % 3 === 0 ? 0.6 : 0.08;
    let s = startDuel(seed);
    expect(view(s)).toEqual({ ...old.state });
    for (let guard = 0; !s.over && guard < 400; guard++) {
      s.hand.forEach((c, i) => { // previews
        const a = resolve(s, c), b = old.result(i < old.state.hand.length ? old.state.hand[i] : 0);
        expect([a.damage, a.hurt, a.block, a.draw, a.atk, a.name, a.locked]).toEqual([b.d, b.hurt, b.b, b.x, b.a, b.name.replace(' · Cooling', ' rests').replace('Vaporise', 'Vaporize'), !!b.locked]); // the two words that were changed
        expect(forecast(s, a)).toEqual(old.forecast(b));
        if (a.k) seen.add(a.k);
      });
      const roll = rand(dice), i = Math.floor(rand(dice) * s.hand.length);
      if (roll < 0.12 && s.hand.length) { old.retain(i); s = toggleKeep(s, s.hand[i]!.uid); }
      else if (s.left && s.hand.length && roll > 0.12 + lazy) { await old.play(i); s = playCard(s, s.hand[i]!.uid).at(-1)!.s; }
      else { await old.end(); s = endTurn(s).at(-1)!.s; }
      const o = { ...old.state };
      if (s.over && s.over === 'win' && !s.foe) ends.add('win');
      if (s.over === 'loss') ends.add('loss');
      expect(view(s)).toEqual(o);
      expect(s.hand.findIndex(c => c.uid === s.kept)).toBe(old.kept);
      compared++;
    }
    expect(s.over).not.toBeNull();
  }
  expect([...ends].sort()).toEqual(['loss', 'win']);
  expect(seen.size).toBe(16); // all 15 reactions, plus resonance
  console.log(`compared ${compared} actions`);
}, 60000);
