// Bots used by the tests and by `npm run sim`.
import { FIGHTS } from '../src/content/enemies.ts';
import { affordable, aim, burnDamage, endTurn, foes, forecast, playCard, type Combat, type Step } from '../src/core/combat.ts';
import { stats } from '../src/content/cards.ts';
import { EVENTS } from '../src/content/events.ts';
import { FIRST_HERO } from '../src/content/heroes.ts';
import { int, hash } from '../src/core/rng.ts';
import * as R from '../src/core/run.ts';
import type { Rng } from '../src/core/types.ts';

export type Brain = 'random' | 'greedy' | 'planner';

function worth(s: Combat): number {
  if (s.over === 'win') return 1e6 + s.hp;
  const lost = forecast(s).lost;
  // A second enemy alive is worth more than its health: it keeps attacking.
  return foes(s).reduce((n, f) => n - f.foe - 10 + f.burn * burnDamage(s) + f.magma, 0) - (lost >= s.hp ? 1e5 : lost * 2.2);
}
export interface Move { uid: number; slot: number }
const moves = (s: Combat): Move[] => s.hand.filter(c => affordable(s, c)).flatMap(c => foes(s).map(f => ({ uid: c.uid, slot: f.slot })));
/** Aims, then plays. */
export const make = (s: Combat, m: Move) => playCard(aim(s, m.slot), m.uid);
/** greedy looks one card ahead; planner searches the turn with a small beam. */
export function chooseCard(s: Combat, brain: Brain, dice: Rng): Move | null {
  const open = moves(s);
  if (!open.length) return null;
  if (brain === 'random') return open[int(dice, open.length)]!;
  let beam = [{ s, first: null as Move | null, v: worth(s) }], best = beam[0]!;
  for (let d = 0; d < (brain === 'greedy' ? 1 : 7) && beam.length; d++) {
    beam = beam.flatMap(b => b.s.over ? [] : moves(b.s).map(m => {
      const n = make(b.s, m).at(-1)!.s;
      return { s: n, first: b.first ?? m, v: worth(n) };
    })).sort((a, b) => b.v - a.v).slice(0, 14);
    if (beam[0] && beam[0].v > best.v) best = beam[0];
  }
  return best.first ?? (brain === 'greedy' ? open[0]! : null);
}

export function playRun(seed: string, brain: Brain, onFight?: (id: string, before: number, s: Combat) => void, check?: (r: R.Run) => void, perks: Record<string, number> = {}, hero = FIRST_HERO, rank = 0): R.Run {
  let run = R.newRun(seed, hash(seed), perks, hero, rank);
  const dice: Rng = { s: hash(`${seed}/bot`) };
  for (let guard = 0; run.screen.k !== 'end'; guard++) {
    if (guard > 900) throw new Error(`Run ${seed} is stuck on ${run.screen.k}`);
    check?.(run);
    const sc = run.screen;
    if (sc.k === 'keepsake') run = R.chooseKeepsake(run, sc.relics[int(dice, sc.relics.length)]!);
    else if (sc.k === 'map') { const n = R.reachable(run); const t = n[int(dice, n.length)]!; run = R.travel(run, t.row, t.col); }
    else if (sc.k === 'rest') run = R.rest(run, run.hp < run.maxHp * 0.7 ? 'heal' : R.pickable(run, 'upgrade').length ? 'upgrade' : 'heal');
    else if (sc.k === 'pick') { const all = R.pickable(run, sc.mode), basic = all.filter(c => (stats(c).rarity === 'starter') === (sc.mode === 'remove' || sc.mode === 'transform')), p = basic.length ? basic : all; run = R.pickCard(run, p[int(dice, p.length)]!.uid); }
    else if (sc.k === 'shop') {
      const relic = sc.relics.find(x => x.price <= run.gold), card = sc.cards.find(x => x.price <= run.gold && stats(x.card).rarity === 'rare');
      if (brain === 'random') run = R.leaveShop(run);
      else if (relic) run = R.buyRelic(run, relic.id);
      else if (R.canRemove(run) && R.removePrice(run) <= run.gold) run = R.buyRemoval(run);
      else if (card) run = R.buyCard(run, card.card.uid);
      else run = R.leaveShop(run);
    }
    else if (sc.k === 'event') {
      if (sc.done !== null) run = R.leaveEvent(run);
      else {
        const all = EVENTS[sc.id]!.choices.map((c, i) => ({ c, i })).filter(x => !R.blocked(run, x.c));
        const safe = all.filter(x => run.hp + (x.c.hp ?? 0) > run.maxHp * 0.4), from = safe.length ? safe : all;
        run = R.chooseEvent(run, from[int(dice, from.length)]!.i);
      }
    } else if (sc.k === 'reward') {
      if (sc.relics.length) run = R.takeRelic(run, sc.relics[0]!);
      else run = R.takeCard(run, (sc.cards.find(c => stats(c).rarity === 'rare') ?? sc.cards[int(dice, sc.cards.length)]!).uid);
    } else if (sc.k === 'combat') {
      let s = sc.combat;
      const before = s.hp;
      for (let t = 0; !s.over; t++) {
        if (t > 600) throw new Error(`Fight with ${FIGHTS[s.fight]!.name} never ends`);
        const move = chooseCard(s, brain, dice);
        const steps: Step[] = move ? make(s, move) : endTurn(s);
        s = steps.at(-1)!.s;
        run = R.setCombat(run, s, steps);
        check?.(run);
      }
      onFight?.(s.fight, before, s);
      run = R.finishCombat(run);
    }
  }
  return run;
}
