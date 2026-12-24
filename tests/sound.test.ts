import { readdirSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { REACTIONS } from '../src/content/elements.ts';
import { ENEMIES, FIGHTS } from '../src/content/enemies.ts';
import { newDuel, newRun, type Run, type Screen } from '../src/core/run.ts';
import { ELEMENT_KEYS } from '../src/art/settings.ts';
import { LOOPS, SOUNDS, SWINGS, trackFor } from '../src/fx/score.ts';

const files = readdirSync('public/sound').map(f => f.replace(/\.mp3$/, '')).sort(), has = new Set<string>(SOUNDS);

test('public/sound holds exactly the sounds the game asks for', () => {
  expect(files).toEqual([...SOUNDS, ...Object.keys(LOOPS).map(l => (l === 'sea' ? l : `music-${l}`))].sort());
});
test('every loop is long enough to repeat without a gap', () => {
  // The files have a constant bit rate: 160 kbit/s for music, 128 for the rest.
  for (const [name, seconds] of Object.entries(LOOPS)) {
    const sea = name === 'sea', held = statSync(`public/sound/${sea ? name : `music-${name}`}.mp3`).size * 8 / (sea ? 128000 : 160000);
    expect(held - seconds, name).toBeGreaterThan(sea ? 0.45 : 0.9);
    expect(held - seconds, name).toBeLessThan(sea ? 0.7 : 1.2);
  }
});
test('every element and reaction has its own sound', () => {
  for (const e of ELEMENT_KEYS) { expect(has.has(`cast-${e}`), e).toBe(true); expect(has.has(`hit-${e}`), e).toBe(true); }
  for (const r of Object.values(REACTIONS)) expect(has.has(r.name.toLowerCase()), r.name).toBe(true);
});
test('every enemy has a way of attacking', () => {
  for (const e of Object.values(ENEMIES)) expect(SWINGS[e.art], e.id).toBeDefined();
  const known = new Set(Object.values(ENEMIES).map(e => e.art));
  for (const id of Object.keys(SWINGS)) expect(known.has(id), id).toBe(true);
});
test('each place and fight has the right music', () => {
  const at = (screen: Screen) => trackFor({ screen }), run: Run = newRun('SOUND', 1), duel = newDuel(1);
  expect(trackFor(null)).toBe('map');
  expect(trackFor(run)).toBe('map');
  expect(trackFor(duel)).toBe('battle');
  if (duel.screen.k !== 'combat') throw new Error('The duel should start in a fight');
  const fight = (id: string) => at({ k: 'combat', combat: { ...(duel.screen as Extract<Screen, { k: 'combat' }>).combat, fight: id } });
  for (const f of Object.values(FIGHTS)) expect(fight(f.id), f.id).toBe(f.kind === 'elite' || f.kind === 'boss' ? f.kind : 'battle');
  expect(at({ k: 'rest' })).toBe('calm');
  expect(at({ k: 'pick', mode: 'upgrade', then: { k: 'map' }, back: { k: 'rest' } })).toBe('calm');
  expect(at({ k: 'pick', mode: 'remove', then: { k: 'map' }, back: null })).toBe('map');
  expect(at({ k: 'end', won: true })).toBe('map');
  expect(at({ k: 'end', won: false })).toBe(null);
});
