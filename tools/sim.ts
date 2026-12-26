// Plays many whole runs and prints how they went. Usage: npm run sim [runs] [detail] [hero=exile]
// Each upgrade level and bot runs in its own process, so a full check takes seconds.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FIGHTS } from '../src/content/enemies.ts';
import { FIRST_HERO } from '../src/content/heroes.ts';
import { UPGRADES } from '../src/content/lighthouse.ts';
import { OWN, SHARED } from '../src/content/unlocks.ts';
import { playRun, type Brain } from './bots.ts';

const args = process.argv.slice(2), named = (key: string) => args.find(a => a.startsWith(`${key}=`))?.split('=')[1];
const runs = Number(args.find(a => /^\d+$/.test(a)) ?? 200), detail = args.includes('detail'), hero = named('hero') ?? FIRST_HERO, part = named('part');
const levels = (share: number) => Object.fromEntries(UPGRADES.map(u => [u.id, Math.floor(u.levels.length * share)]));
const LEVELS = [['no upgrades', 0], ['half the upgrades', 0.5], ['every upgrade', 1]] as const, BRAINS: Brain[] = ['random', 'greedy', 'planner', 'drafter'];

function play(label: string, share: number, brain: Brain) {
  // The pearl bars fill along with the Lighthouse.
  const perks = levels(share), open = { own: Math.floor(OWN.length * share), shared: Math.floor(SHARED.length * share) };
  // The drafter tests every card it is offered in practice fights, so it is by far the slowest.
  const n = brain === 'drafter' ? Math.ceil(runs / 5) : brain === 'planner' ? Math.ceil(runs / 2) : runs, seen: Record<string, { n: number; won: number; turns: number; lost: number }> = {}, reached = [0, 0, 0];
  let won = 0, finale = 0, deck = 0;
  for (let i = 0; i < n; i++) {
    const r = playRun(`sim-${i}`, brain, (id, before, s) => {
      const e = (seen[id] ??= { n: 0, won: 0, turns: 0, lost: 0 });
      e.n++; e.turns += s.turn; e.lost += before - s.hp; if (s.over === 'win') e.won++;
    }, undefined, perks, hero, open);
    for (let a = 0; a <= r.act; a++) reached[a]!++;
    if (r.act === 2 && r.path.length === r.map.length) finale++;
    if (r.screen.k === 'end' && r.screen.won) won++;
    deck += r.deck.length;
  }
  const pc = (x: number) => `${(100 * x / n).toFixed(0)}%`.padStart(4);
  console.log(`${label.padEnd(18)} ${brain.padEnd(8)} won ${pc(won)}  reached act 2 ${pc(reached[1]!)}  act 3 ${pc(reached[2]!)}  final boss ${pc(finale)}  deck ${(deck / n).toFixed(0)}  (${n} runs)`);
  if (detail && brain === 'planner') for (const [id, e] of Object.entries(seen).sort((a, b) => FIGHTS[a[0]]!.act - FIGHTS[b[0]]!.act || a[0].localeCompare(b[0])))
    console.log(`   act ${FIGHTS[id]!.act + 1} ${FIGHTS[id]!.kind.padEnd(7)} ${id.padEnd(24)} won ${(100 * e.won / e.n).toFixed(0).padStart(3)}%  turns ${(e.turns / e.n).toFixed(1).padStart(4)}  HP lost ${(e.lost / e.n).toFixed(1).padStart(5)}  (${e.n})`);
}

if (part) { const [label, share] = LEVELS[Number(part[0])]!; play(label, share, BRAINS[Number(part[1])]!); }
else {
  const all = LEVELS.flatMap((_, l) => BRAINS.map((_, b) => new Promise<string>((done, fail) =>
    execFile(process.execPath, [fileURLToPath(import.meta.url), ...args, `part=${l}${b}`], (e, out, err) => (e ? fail(new Error(err)) : done(out))))));
  for (const out of all) process.stdout.write(await out);
}
