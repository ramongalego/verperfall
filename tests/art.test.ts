import { REACTIONS } from '../src/content/elements.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ASSETS, FIGHTER_LIST } from '../src/art/manifest.ts';
import { EFFECTS, ELEMENT_KEYS, FIELD, FIGHTERS, lookOf, MOVES, SCENES, TIMING } from '../src/art/settings.ts';
import { CUES, FACES, POINTS, POSES, SCENE_LAYERS } from '../src/art/types.ts';
import { CARDS } from '../src/content/cards.ts';
import { ACTS, ENEMIES } from '../src/content/enemies.ts';
import { EVENTS } from '../src/content/events.ts';
import { HEROES } from '../src/content/heroes.ts';
import { TIDES } from '../src/content/tides.ts';

const files = readdirSync('public/art', { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith('.')).map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('public/art/')[1]!);
const id = (f: string) => f.replace(/\.(png|webp|svg)$/, '');

test('every file in public/art is in the manifest, under a name the game will find', () => {
  // A layer may also have a version for another pose, such as attack-hair.
  const layer = (f: string) => { const [, who, , l] = /^fighters\/([^/]+)\/([a-z]+)-(.+)$/.exec(id(f)) ?? []; return !!who && l! in lookOf(who).layers; };
  expect(files.filter(f => !ASSETS.has(id(f) as never) && !layer(f) && !Object.values(EFFECTS.emitters).some(e => `fx/${e.image}` === id(f)))).toEqual([]);
});
test('no picture exists twice in different formats', () => {
  expect(files.filter((f, i) => files.findIndex(g => id(g) === id(f)) !== i)).toEqual([]);
});
test('every icon exists, and is plain SVG with a viewBox', () => {
  for (const a of ASSETS.values()) if (a.group === 'Icons') {
    const file = files.find(f => id(f) === a.id);
    expect(file, a.id).toBeDefined();
    if (file!.endsWith('.svg')) { const text = readFileSync(`public/art/${file}`, 'utf8'); expect(text, a.id).toMatch(/<svg[^>]*viewBox=/); expect(text, a.id).not.toMatch(/<script|<foreignObject|\son\w+=|href=/i); }
  }
});
test('fighter settings name real fighters, poses, points and faces', () => {
  const ids = new Set(FIGHTER_LIST.map(f => f.id)), stances: string[] = [...POSES, ...MOVES];
  for (const e of Object.values(ENEMIES)) expect(ids.has(e.art), e.id).toBe(true);
  for (const k of Object.keys(FIGHTERS)) expect(k === 'default' || ids.has(k), k).toBe(true);
  for (const f of ids) {
    const l = lookOf(f);
    expect(FACES).toContain(l.faces);
    expect(Object.keys(l.points).sort()).toEqual([...POINTS].sort());
    expect(l.scale).toBeGreaterThan(0); expect(l.anchor.y).toBeGreaterThan(0); expect(l.idle.seconds).toBeGreaterThan(0);
    for (const [p, s] of Object.entries(l.sheets)) { expect(stances).toContain(p); expect(s!.frames).toBeLessThanOrEqual(s!.cols * s!.rows); }
    for (const [p, size] of Object.entries(l.poses ?? {})) { expect(stances).toContain(p); expect(size).toBeGreaterThan(0); }
    for (const x of Object.values(l.layers)) expect(x.seconds).toBeGreaterThan(0);
  }
});
test('every playable hero has a place for a picture of each move', () => {
  for (const id of Object.keys(HEROES)) for (const m of MOVES) expect(ASSETS.has(`fighters/${id}/${m}`), `${id} ${m}`).toBe(true);
});
test('every playable hero has a place for a portrait', () => {
  for (const id of Object.keys(HEROES)) expect(ASSETS.get(`portraits/${id}`), id).toMatchObject({ w: 1024, h: 1536 });
});
test('every event and every tide has a place for a picture', () => {
  for (const id of Object.keys(EVENTS)) expect(ASSETS.get(`events/${id}`), id).toMatchObject({ w: 1024, h: 1536 });
  for (const t of TIDES) if (t) expect(ASSETS.get(`fx/${t.art}`), t.name).toMatchObject({ w: 1536, h: 1024, alpha: true });
});
test('scene settings are complete', () => {
  expect(SCENES.battles).toHaveLength(ACTS.length);
  for (const s of [...SCENES.battles, 'title', 'map', 'rest', 'event', 'shop', 'lighthouse']) expect(SCENES.scenes[s], s).toBeDefined();
  for (const [k, s] of Object.entries(SCENES.scenes)) {
    if (s.fallback) expect(files.map(id), k).toContain(`scenes/${s.fallback}/background`);
    for (const l of Object.keys(s.layers)) expect(SCENE_LAYERS).toContain(l);
    if (s.particles) expect(EFFECTS.emitters[s.particles.emitter], k).toBeDefined();
  }
});
test('effect settings only point at things that exist', () => {
  expect(EFFECTS.inks).toHaveLength(6);
  for (const s of Object.values(EFFECTS.sheets)) expect(s.frames).toBeLessThanOrEqual(s.cols * s.rows);
  const reactions = ['resonance', ...Object.values(REACTIONS).map(r => r.name.toLowerCase())];
  for (const key of reactions) expect(EFFECTS.cues[`reaction.${key}`]?.sheet).toBeTruthy();
  for (const [k, c] of Object.entries(EFFECTS.cues)) {
    const [cue, more] = k.split('.');
    expect(CUES, k).toContain(cue);
    if (more) expect((cue === 'reaction' && reactions.includes(more)) || more in CARDS || ELEMENT_KEYS.includes(more as never), k).toBe(true);
    if (c.at) expect(POINTS, k).toContain(c.at);
    if (c.overlay) expect(EFFECTS.overlays[c.overlay], k).toBeDefined();
    if (c.particles) expect(EFFECTS.emitters[c.particles], k).toBeDefined();
    if (c.sheet) for (const e of c.sheet.includes('{element}') ? ELEMENT_KEYS : ['']) expect(EFFECTS.sheets[c.sheet.replace('{element}', e)], k).toBeDefined();
  }
  for (const c of Object.keys(EFFECTS.vectors)) expect(CARDS[c], c).toBeDefined();
});
test('timings and positions make sense', () => {
  for (const [k, v] of Object.entries(TIMING)) expect(v, k).toBeGreaterThanOrEqual(0);
  expect(TIMING.effect).toBeGreaterThan(TIMING.hit); expect(TIMING.hit).toBeGreaterThan(0);
  expect(FIELD.alone.x).toHaveLength(1); expect(FIELD.pair.x).toHaveLength(2);
});
test('the rules never look at art, screens or timers', () => {
  for (const f of readdirSync('src/core')) expect(readFileSync(`src/core/${f}`, 'utf8'), f).not.toMatch(/from '\.\.\/(art|ui|fx|dev)|document\.|window\.|setTimeout/);
});
