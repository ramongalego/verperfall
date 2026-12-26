// When each goal in content/goals.ts counts as met.
import type { Combat, Step } from './combat.ts';
import type { Run } from './run.ts';

/** Goals met by a card, a finisher or the enemies' turn. `hurt` is the health lost in this fight so far. */
export function metInFight(before: Combat, steps: Step[], hurt: number): string[] {
  const met = new Set<string>(), end = steps.at(-1)?.s;
  for (const { e, s } of steps) {
    const blow = e.t === 'play' ? e.out.hurt + (e.out.side?.hurt ?? 0) : e.t === 'finisher' ? e.hits.reduce((n, h) => n + h.amount, 0) : 0;
    if (e.t === 'play' && blow >= 100) met.add('heavy');
    if (blow && before.other && end!.over === 'win') met.add('pair');
    if (e.t === 'finisher') met.add('finisher');
    if (e.t === 'frozen') met.add('freeze');
    if (e.t === 'attack' && !e.loss && e.raw >= 20) met.add('wall');
    if (new Set(s.fresh).size >= 4) met.add('mixes');
  }
  if (end?.over === 'win') { if (!hurt) met.add('untouched'); if (end.turn <= 2) met.add('quick'); }
  return [...met];
}
/** Goals met by winning a fight of this kind. */
export const metByWinning = (run: Run, type: string | undefined): string[] => type === 'elite' ? ['elite']
  : type === 'boss' ? ['boss', ...(run.hp * 2 >= run.maxHp ? ['strong'] : []), ...(run.deck.length <= 18 ? ['small'] : [])] : [];
