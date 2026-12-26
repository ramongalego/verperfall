// Browser test helper: plays runs through the real screens with key presses. In dev, from the console:
//   const { drive } = await import('/tools/ui-driver.ts'); await drive(app, { runs: 1 })
import type { App } from '../src/app.ts';
import { FIRST_HERO } from '../src/content/heroes.ts';
import { hash } from '../src/core/rng.ts';
import { keepsakes } from '../src/core/run.ts';
import { chooseCard, FINISH } from './bots.ts';
import type { Combat } from '../src/core/combat.ts';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

export async function drive(app: App, { runs = 1, until = '', perks = false }: { runs?: number; until?: string; /** Extra health, to be sure of seeing all three acts. */ perks?: boolean } = {}) {
  const log: string[] = [], errors: string[] = [];
  const fail = (e: ErrorEvent | PromiseRejectionEvent) => errors.push(String('reason' in e ? e.reason?.stack ?? e.reason : e.message));
  window.addEventListener('error', fail); window.addEventListener('unhandledrejection', fail);
  Object.assign(window, { driveLog: log, driveErrors: errors });
  for (let i = 0; i < runs; i++) {
    app.startRun(`UI${i}`, FIRST_HERO, keepsakes(hash(`UI${i}`), app.meta.levels)[i % 3]!);
    if (perks) app.go({ ...app.run!, maxHp: 400, hp: 400 });
    let idle = 0, before = '';
    while (app.run && app.run.screen.k !== 'end') {
      const s = app.run.screen, now = JSON.stringify(app.run);
      if (s.k === until || (s.k === 'combat' && s.combat.fight === until)) return { log, errors };
      idle = now === before ? idle + 1 : 0; before = now;
      if (idle > 150) { errors.push(`Stuck on ${s.k}: ${document.querySelector('#scene')?.textContent?.slice(0, 200)}`); return { log, errors }; }
      if (s.k === 'combat') {
        const b = (app as unknown as { view: { busy: string; zone: string; last: number; s: Combat; focus(): void } }).view;
        if (b.busy || b.s.over) { await sleep(40); continue; }
        const move = chooseCard(b.s, 'planner', { s: 1 });
        if (!move) key('Enter'); else if (move.uid === FINISH) key('c'); else { if (move.slot !== b.s.slot) key('q'); b.zone = 'hand'; b.last = b.s.hand.findIndex(c => c.uid === move.uid); key('z'); }
      } else if (s.k === 'shop' && Math.random() < 0.3) key('x');
      else { if (Math.random() < 0.4) key(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][Math.floor(Math.random() * 4)]!); if (!app.modalOpen || Math.random() < 0.5) key('z'); }
      if (log.at(-1) !== s.k) log.push(s.k);
      await sleep(60);
    }
    log.push(app.run?.screen.k === 'end' && app.run.screen.won ? 'WON' : 'LOST');
  }
  return { log, errors };
}
