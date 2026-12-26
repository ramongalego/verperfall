// Bots used by the tests and by `npm run sim`.
import { FIGHTS } from '../src/content/enemies.ts';
import { affordable, aim, burnDamage, endTurn, finisher, finisherReady, foes, forecast, nextAttack, playCard, startCombat, unleash, type Combat, type Step } from '../src/core/combat.ts';
import { stats } from '../src/content/cards.ts';
import { EVENTS } from '../src/content/events.ts';
import { FIRST_HERO } from '../src/content/heroes.ts';
import { NOTHING } from '../src/content/unlocks.ts';
import { int, hash } from '../src/core/rng.ts';
import * as R from '../src/core/run.ts';
import type { CardInst, Power, Rng } from '../src/core/types.ts';

/** The drafter plays like the planner, and tries every card it is offered in practice fights before taking one. The others take rares first and ignore what their deck needs. */
export type Brain = 'random' | 'greedy' | 'planner' | 'drafter';

/** Roughly what a lasting power is worth for each turn a fight goes on. Without this no bot would spend an action on one. */
const LASTING: Record<Power, number> = { current: 12, pyre: 12, rime: 10, storm: 14, breath: 12, bedrock: 4, road: 10, howl: 14, hymn: 14, kata: 12, brittle: 14 };
/** Damage a deck deals in a usual turn, to guess how long a fight still lasts. */
const PER_TURN = 45;
/** What a planner gives for a broken link at once, and for each turn left to use it, and for a point taken off a later attack. */
const LINK = [2, 1.5, 1.2] as const;

function worth(s: Combat, ahead = true): number {
  if (s.over === 'win') return 1e6 + s.hp + s.maxHp;
  const lost = forecast(s).lost, turns = Math.min(5, foes(s).reduce((n, f) => n + f.foe, 0) / PER_TURN), powers = s.powers.reduce((n, p) => n + LASTING[p], 0) * turns;
  // A broken link makes every later hit stronger and is a step toward the finisher, so it is worth less when the fight is nearly over.
  const chain = finisher(s) ? s.meter * (ahead ? LINK[0] + LINK[1] * Math.min(2, turns) : 2.5) - (s.brand !== null ? 3 : 0) : 0;
  // What was taken off a later attack is like Block you may turn out not to need.
  const later = foes(s).reduce((n, f) => n + (f.dull ? nextAttack(s, f, true) - nextAttack(s, f) : 0), 0) * (ahead ? LINK[2] : 0);
  // A second enemy alive is worth more than its health: it keeps attacking. Burn counts for less, since the fight may end first.
  // What waits for the next turn, what hits back at whoever attacks, and what cards have grown.
  const soon = s.soon.block * 1.1 + s.soon.draw * 4 + s.soon.actions * 11, answer = s.answer.reduce((n, x) => n + x.amount, 0);
  const back = foes(s).reduce((n, f) => n + (f.atk > 0 && !f.frozen ? Math.min(f.foe, answer) * 0.95 : 0), 0);
  const growth = Object.entries(s.grown).reduce((n, [uid, times]) => n + ([...s.used, ...s.hand].some(c => c.uid === Number(uid)) ? times * 0.6 * turns : 0), 0);
  return soon + back + growth + foes(s).reduce((n, f) => n - f.foe - 10 + f.burn * burnDamage(s) * 0.6 + f.magma, powers + chain + later) - (lost >= s.hp ? 1e5 : lost * 2.2);
}
/** `uid` FINISH stands for the hero's finisher. */
export interface Move { uid: number; slot: number }
export const FINISH = -999;
const moves = (s: Combat): Move[] => [...(finisherReady(s) ? [{ uid: FINISH, slot: s.slot }] : []), ...s.hand.filter(c => affordable(s, c)).flatMap(c => foes(s).map(f => ({ uid: c.uid, slot: f.slot })))];
/** Aims, then plays. */
export const make = (s: Combat, m: Move) => (m.uid === FINISH ? unleash(s) : playCard(aim(s, m.slot), m.uid));
/** greedy looks one card ahead; planner searches the turn with a small beam. */
export function chooseCard(s: Combat, brain: Brain, dice: Rng, width = 14): Move | null {
  const open = moves(s);
  if (!open.length) return null;
  if (brain === 'random') return open[int(dice, open.length)]!;
  // The greedy bot does not think about later turns.
  const ahead = brain !== 'greedy';
  let beam = [{ s, first: null as Move | null, v: worth(s, ahead) }], best = beam[0]!;
  for (let d = 0; d < (brain === 'greedy' ? 1 : 7) && beam.length; d++) {
    beam = beam.flatMap(b => b.s.over ? [] : moves(b.s).map(m => {
      const n = make(b.s, m).at(-1)!.s;
      return { s: n, first: b.first ?? m, v: worth(n, ahead) };
    })).sort((a, b) => b.v - a.v).slice(0, width);
    if (beam[0] && beam[0].v > best.v) best = beam[0];
  }
  return best.first ?? (brain === 'greedy' ? open[0]! : null);
}

/** How well a deck does against this act's fights: health left on average, and a heavy price for losing. */
function practice(run: R.Run, deck: R.Run['deck']): number {
  const fights = Object.values(FIGHTS).filter(f => f.act === run.act && f.kind !== 'duel');
  let total = 0;
  fights.forEach((f, i) => {
    let s = startCombat({ enemy: f.id, hero: run.hero, hp: run.maxHp, maxHp: run.maxHp, deck, relics: run.relics, seed: 100 + i, scale: 1.12, might: 1 });
    for (let t = 0; !s.over && t < 200; t++) { const m = chooseCard(s, 'planner', { s: 1 }, 3); s = (m ? make(s, m) : endTurn(s)).at(-1)!.s; }
    total += (s.over === 'win' ? s.hp : -20) * (f.kind === 'boss' ? 2 : 1);
  });
  return total;
}
/** Limits the drafter to one kind of card, to check that different styles can win. */
export type Style = 'attack' | 'guard';
const guards = (c: CardInst) => { const s = stats(c); return !!(s.block || s.weaken || s.freeze || s.onReact.block || s.opener.block || s.spend?.block || ['rime', 'bedrock', 'current'].includes(s.power ?? '')); };
/** The offered card that helps most, or null if the deck is better without any. */
function draft(run: R.Run, offered: CardInst[], style?: Style): CardInst | null {
  const cards = offered.filter(c => !style || guards(c) === (style === 'guard'));
  let best: CardInst | null = null, most = practice(run, run.deck);
  for (const c of cards) { const n = practice(run, [...run.deck, c]); if (n > most) { most = n; best = c; } }
  return best;
}

export interface Watch {
  onFight?: (id: string, before: number, s: Combat) => void;
  check?: (r: R.Run) => void;
  onPick?: (offered: CardInst[], taken: CardInst | null, r: R.Run) => void;
}
export function playRun(seed: string, brain: Brain, onFight?: Watch['onFight'], check?: Watch['check'], perks: Record<string, number> = {}, hero = FIRST_HERO, open = NOTHING, onPick?: Watch['onPick'], style?: Style): R.Run {
  const dice: Rng = { s: hash(`${seed}/bot`) }, relics = R.keepsakes(hash(seed), perks, open);
  let run = R.newRun(seed, hash(seed), perks, hero, open, relics[int(dice, relics.length)]);
  for (let guard = 0; run.screen.k !== 'end'; guard++) {
    if (guard > 900) throw new Error(`Run ${seed} is stuck on ${run.screen.k}`);
    check?.(run);
    const sc = run.screen;
    if (sc.k === 'map') { const n = R.reachable(run); const t = n[int(dice, n.length)]!; run = R.travel(run, t.row, t.col); }
    else if (sc.k === 'rest') {
      const up = R.pickable(run, 'upgrade').length;
      run = R.rest(run, brain !== 'random' && up && run.gold >= R.STAY && run.hp < run.maxHp * 0.9 ? 'both' : run.hp < run.maxHp * 0.7 || !up ? 'heal' : 'upgrade');
    }
    else if (sc.k === 'pick') { const all = R.pickable(run, sc.mode), cut = sc.mode === 'remove' || sc.mode === 'transform', basic = all.filter(c => (stats(c).rarity === 'starter') === cut), grit = cut ? all.filter(c => stats(c).inert) : [], p = grit.length ? grit : basic.length ? basic : all; run = R.pickCard(run, p[int(dice, p.length)]!.uid); }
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
      else {
        const card = brain === 'drafter' ? draft(run, sc.cards, style) : sc.cards.find(c => stats(c).rarity === 'rare') ?? sc.cards[int(dice, sc.cards.length)]!;
        onPick?.(sc.cards, card, run);
        run = R.takeCard(run, card && card.uid);
      }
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
