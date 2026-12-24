// Plays many whole runs and prints how they went. Usage: npm run sim [runs] [detail]
import { FIGHTS } from '../src/content/enemies.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { playRun, type Brain } from './bots.ts';

const runs = Number(process.argv[2] ?? 200), detail = process.argv.includes('detail');
const half = Object.fromEntries(UPGRADES.map(u => [u.id, Math.floor(u.levels.length / 2)])), full = Object.fromEntries(UPGRADES.map(u => [u.id, u.levels.length]));
for (const [label, perks] of [['no upgrades', {}], ['half the upgrades', half], ['every upgrade', full]] as const) {
  console.log(`\n== ${label}`);
  for (const brain of ['random', 'greedy', 'planner'] as Brain[]) {
    const n = brain === 'planner' ? Math.ceil(runs / 2) : runs, seen: Record<string, { n: number; won: number; turns: number; lost: number }> = {};
    const reached = [0, 0, 0];
    let won = 0, finale = 0, deck = 0;
    for (let i = 0; i < n; i++) {
      const r = playRun(`sim-${i}`, brain, (id, before, s) => {
        const e = (seen[id] ??= { n: 0, won: 0, turns: 0, lost: 0 });
        e.n++; e.turns += s.turn; e.lost += before - s.hp; if (s.over === 'win') e.won++;
      }, undefined, perks);
      for (let a = 0; a <= r.act; a++) reached[a]!++;
      if (r.act === 2 && r.path.length === 9) finale++;
      if (r.screen.k === 'end' && r.screen.won) won++;
      deck += r.deck.length;
    }
    const pc = (x: number) => `${(100 * x / n).toFixed(0)}%`.padStart(4);
    console.log(`${brain.padEnd(8)} won ${pc(won)}  reached act 2 ${pc(reached[1]!)}  act 3 ${pc(reached[2]!)}  final boss ${pc(finale)}  deck ${(deck / n).toFixed(0)}  (${n} runs)`);
    if (detail && brain !== 'random') for (const id of Object.values(FIGHTS).sort((a, b) => a.act - b.act || b.kind.localeCompare(a.kind)).map(f => f.id)) { const e = seen[id]; if (e) console.log(`   ${FIGHTS[id]!.act + 1} ${FIGHTS[id]!.kind.padEnd(6)} ${FIGHTS[id]!.name.padEnd(22)} n ${String(e.n).padStart(4)}  won ${(100 * e.won / e.n).toFixed(0).padStart(3)}%  turns ${(e.turns / e.n).toFixed(1).padStart(4)}  HP lost ${(e.lost / e.n).toFixed(1)}`); }
  }
}
