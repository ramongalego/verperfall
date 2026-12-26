// The art playground, at /art.html while `npm run dev` is running. It is not part of the built game.
// It shows the game's own components, changes the live settings, and can save them to src/art/settings/.
import '../ui/styles/index.css';
import './playground.css';
import { App } from '../app.ts';
import { ASSETS, FIGHTER_LIST, PLAYER_IDS } from '../art/manifest.ts';
import { EFFECTS, ELEMENT_KEYS, FIELD, FIGHTERS, INTERFACE, lookOf, MOVES, SCENES, sceneLayer, TIMING } from '../art/settings.ts';
import { CUES, POINTS, POSES, SCENE_LAYERS, type FighterLook, type Stance } from '../art/types.ts';
import { CARD_LIST, stats } from '../content/cards.ts';
import { REACTIONS } from '../content/elements.ts';
import { FIRST_HERO, HEROES } from '../content/heroes.ts';
import { ENEMIES, FIGHTS } from '../content/enemies.ts';
import { TIDES } from '../content/tides.ts';
import { startCombat } from '../core/combat.ts';
import { newRun } from '../core/run.ts';
import { Battlefield, type Cue } from '../fx/battlefield.ts';
import { listen } from '../input/input.ts';
import { artUrl, hasArt, loadImage, shareArt } from '../ui/assets.ts';
import { Backdrop } from '../ui/backdrop.ts';
import { Battle } from '../ui/battle.ts';
import { cardShown } from '../ui/card.ts';
import { LAYOUTS } from '../ui/cardLayouts.ts';
import { h } from '../ui/dom.ts';

const tools = document.querySelector<HTMLElement>('#tools')!, stage = document.querySelector<HTMLElement>('main')!;
shareArt();

/** What is selected. Kept in the address, so a reload after changing a picture comes back to the same place. */
const pick: Record<string, string> = { tab: 'characters', who: 'exile', against: 'drowned-bride', beside: '', pose: 'idle', scene: 'shore', act: '0', card: 'tidal-fist', layout: INTERFACE.cardLayout, amount: '12', on: '0', cue: 'impact', reaction: 'Vaporize', sheet: 'hit-water', emitter: 'sparks', foe1: 'drowned-bride', foe2: '', hero: 'exile', group: 'all', hand: 'tidal-fist,flame-wave,ice-guard,sky-talon,gale-step,rock-wall', ...Object.fromEntries(new URLSearchParams(location.hash.slice(1))) };
const remember = () => history.replaceState(null, '', `#${new URLSearchParams(pick)}`);

// ---------------------------------------------------------------- small controls

type Kids = (Node | string | null)[];
const section = (title: string, ...kids: Kids) => h('section', null, h('h3', null, title), ...kids);
/** A slider and a number box for one value of a live settings object. */
function slide<T extends object>(label: string, of: T, key: keyof T, min: number, max: number, step: number, changed: () => void) {
  const value = String(of[key] ?? 0), set = (e: Event) => { const n = Number((e.target as HTMLInputElement).value); (of[key] as unknown) = n; a.value = b.value = String(n); changed(); };
  const a = h<HTMLInputElement>('input', { type: 'range', min, max, step, value, oninput: set }), b = h<HTMLInputElement>('input', { type: 'number', step, value, onchange: set });
  return h('label', null, label, a, b);
}
const tick = (label: string, on: boolean, set: (on: boolean) => void) => h('label.wide', null, label, h('input', { type: 'checkbox', checked: on, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }));
function choose(label: string, key: string, options: [string, string][]) {
  const s = h<HTMLSelectElement>('select', { onchange: () => { pick[key] = s.value; draw(); } }, ...options.map(([v, t]) => h('option', { value: v, selected: v === pick[key] }, t)));
  return h('label.wide', null, label, s);
}
const buttons = (items: [string, () => void, boolean?][]) => h('div.row', null, ...items.map(([t, onclick, on]) => h(`button${on ? '.on' : ''}`, { onclick }, t)));
/** Every value of one settings entry as text, for the ones without a slider. */
function text<T extends object>(of: T, key: keyof T & string, changed: () => void) {
  const box = h<HTMLTextAreaElement>('textarea', { spellcheck: 'false', onchange: () => { try { (of[key] as unknown) = JSON.parse(box.value); box.classList.remove('bad'); changed(); } catch { box.classList.add('bad'); } } });
  box.value = JSON.stringify(of[key] ?? {}, null, 1);
  return box;
}
const note = h('p.note');
async function save(name: string, data: unknown) {
  const r = await fetch(`/__art/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  note.textContent = r?.ok ? `Saved to src/art/settings/${name}.json` : `Could not save: ${r ? await r.text() : 'is the dev server running?'}`;
}
const saver = (label: string, name: string, data: () => unknown) => h('button.save', { onclick: () => void save(name, data()) }, label);
/** Only what differs from the defaults, so the files stay short. */
function differs(value: Record<string, unknown>, base: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(value).flatMap(([k, v]): [string, unknown][] => {
    const b = base[k];
    if (JSON.stringify(v) === JSON.stringify(b)) return [];
    return [[k, ['points', 'idle'].includes(k) ? differs(v as never, b as never) : v]];
  }));
}

// ---------------------------------------------------------------- the stage

let field: Battlefield | null = null, backdrop: Backdrop | null = null, app: App | null = null;
const wave = (id: string) => ({ art: id, name: FIGHTER_LIST.find(f => f.id === id)?.name ?? id });
function clear() { field?.stop(); field = null; app?.show({ kind: 'none', el: h('div'), scene: pick.scene!, help: () => '' }); app = null; backdrop = null; stage.replaceChildren(); stage.dataset.view = 'combat'; stage.dataset.device = 'mouse'; }
function scenery() { backdrop = new Backdrop(stage); stage.append(backdrop.el, backdrop.front); backdrop.show(pick.scene!, Number(pick.act)); }
function fighters(hero: string, foes: string[]) {
  field = new Battlefield(wave(hero), foes.map(wave));
  const layer = h('div.battle', null, field.el);
  stage.append(layer);
  if (backdrop) field.el.append(backdrop.front);
  field.start();
  return field;
}
const people = FIGHTER_LIST.map(f => [f.id, `${hasArt(`fighters/${f.id}/idle`) ? '● ' : '○ '}${f.name}`] as [string, string]);
const foes = people.filter(([id]) => !PLAYER_IDS.includes(id)), scenes = Object.entries(SCENES.scenes).map(([id, s]) => [id, `${hasArt(`scenes/${id}/background`) ? '● ' : '○ '}${s.name.split(',')[0]}`] as [string, string]);
const cards = CARD_LIST.map(c => [c.id, `${hasArt(`cards/${c.id}`) ? '● ' : '○ '}${c.name}`] as [string, string]);

// ---------------------------------------------------------------- characters

function characters() {
  const id = pick.who!, hero = PLAYER_IDS.includes(id), look = lookOf(id), name = wave(id).name, pose = pick.pose as Stance;
  scenery();
  const f = fighters(hero ? id : 'exile', hero ? [pick.against!] : pick.beside === 'left' ? [id, pick.against!] : pick.beside === 'right' ? [pick.against!, id] : [id]);
  const slot = hero || pick.beside !== 'right' ? 0 : 1, me = hero ? f.hero : f.spots[slot]!.fighter;
  me.set(pose);
  const guides = h('div.guides'), moved = () => { f.place(); guide(); };
  f.el.append(guides);
  const guide = () => {
    const feet = me.point('feet'), one = { ...look.points.feet };
    look.points.feet = { x: 0, y: 0 }; const zero = me.point('feet'); look.points.feet = { x: 0, y: 1 }; const top = me.point('feet'); look.points.feet = one;
    guides.replaceChildren(h('div.ground', { style: `top:${100 - FIELD.ground}%` }), h('div.box', { style: `left:${zero.x - 12}%;width:24%;top:${top.y}%;height:${zero.y - top.y}%` }), ...POINTS.map(p => {
      const at = p === 'feet' ? feet : me.point(p);
      return h('div.dot', { 'data-name': p, style: `left:${at.x}%;top:${at.y}%`, onpointerdown: (e: PointerEvent) => {
        const dot = e.target as HTMLElement, r = f.el.getBoundingClientRect(), tall = zero.y - top.y;
        dot.setPointerCapture(e.pointerId);
        dot.onpointermove = m => {
          const x = ((m.clientX - r.left) / r.width) * 100, y = ((m.clientY - r.top) / r.height) * 100, wide = (tall * r.height) / r.width;
          look.points[p] = { x: Math.round(((x - zero.x) / wide) * (hero ? 1 : -1) * 100) / 100, y: Math.round(((zero.y - y) / tall) * 100) / 100 };
          dot.style.left = `${x}%`; dot.style.top = `${y}%`;
        };
        dot.onpointerup = () => { dot.onpointermove = null; guide(); };
      } });
    }));
  };
  requestAnimationFrame(guide);
  const status = (p: Stance) => (hasArt(`fighters/${id}/${p}`) ? '●' : '○'), sheet = look.sheets[pose];
  return [
    choose('Character', 'who', people), hero ? choose('Facing', 'against', foes) : choose('Standing', 'beside', [['', 'Alone'], ['left', 'Left of a pair'], ['right', 'Right of a pair']]), choose('Scene', 'scene', scenes),
    section('Pose', buttons([...POSES, ...(hero ? MOVES : [])].map(p => [`${status(p)} ${p}`, () => { pick.pose = p; draw(); }, p === pose])), h('p', null, '● has its own image. ○ uses the closest pose there is, and a hero without a picture for one move uses attack.')),
    section('Place', slide('Scale', look, 'scale', 0.3, 2, 0.01, moved), slide('Move right', look, 'x', -20, 20, 0.1, moved), slide('Move up', look, 'y', -20, 20, 0.1, moved),
      slide('Feet, across', look.anchor, 'x', 0, 1, 0.005, moved), slide('Feet, down', look.anchor, 'y', 0.5, 1, 0.005, moved), slide('Shadow', look, 'shadow', 0, 2, 0.05, moved),
      tick('Drawn facing right', look.faces === 'right', on => { look.faces = on ? 'right' : 'left'; }), h('p', null, 'The feet belong on the dashed line. Drag the pink points to where effects should appear.')),
    section('Idle movement, for a still image', slide('Breathing %', look.idle, 'breathe', 0, 4, 0.1, () => {}), slide('Swaying %', look.idle, 'sway', 0, 5, 0.1, () => {}), slide('Seconds', look.idle, 'seconds', 0.5, 8, 0.1, () => {})),
    section(`${pose}: sprite sheet`, tick('Animated sheet', !!sheet, on => { if (on) look.sheets[pose] = { cols: 4, rows: 2, frames: 8, fps: 12 }; else delete look.sheets[pose]; draw(); }),
      ...(sheet ? [slide('Columns', sheet, 'cols', 1, 8, 1, () => {}), slide('Rows', sheet, 'rows', 1, 8, 1, () => {}), slide('Frames', sheet, 'frames', 1, 64, 1, () => {}), slide('Per second', sheet, 'fps', 1, 60, 1, () => {}), tick('Repeats', sheet.loop ?? pose === 'idle', on => { sheet.loop = on; })] : [])),
    section('Layers', ...Object.entries(look.layers).flatMap(([l, v]) => [h('p', null, `${hasArt(`fighters/${id}/${pose}-${l}` as never) ? '●' : '○'} fighters/${id}/${pose}-${l}`),
      slide('Swing, degrees', v, 'swing', 0, 25, 0.5, () => {}), slide('Seconds', v, 'seconds', 0.3, 8, 0.1, () => {}), slide('Start', (v.offset ??= 0, v), 'offset', 0, 1, 0.05, () => {}), slide('Pivot, across', v.pivot, 'x', 0, 1, 0.01, () => {}), slide('Pivot, down', v.pivot, 'y', 0, 1, 0.01, () => {}),
      tick('Behind the body', !!v.behind, on => { v.behind = on; }), buttons([[`Remove ${l}`, () => { delete look.layers[l]; draw(); }]])]),
      buttons([['Add a layer', () => { const n = prompt('Layer name, such as cloak or ribbon')?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'); if (n) { look.layers[n] = { pivot: { x: 0.5, y: 0.3 }, swing: 3, seconds: 2.5 }; draw(); } }]])),
    section('Keep it', saver(`Save ${name}`, 'fighters', () => { const own = differs(look as never, FIGHTERS.default as never) as Partial<FighterLook>; if (Object.keys(own).length) FIGHTERS[id] = own; else delete (FIGHTERS as Record<string, unknown>)[id]; return FIGHTERS; })),
  ];
}

// ---------------------------------------------------------------- environments

function environments() {
  const id = pick.scene!, scene = SCENES.scenes[id]!, own = hasArt(`scenes/${id}/background`), redraw = () => backdrop!.draw();
  scenery();
  if (pick.empty !== '1') fighters('exile', [pick.against!]);
  if (!own && scene.fallback) return [choose('Scene', 'scene', scenes), choose('Colour wash', 'act', [['0', 'Act 1 (none)'], ['1', 'Act 2'], ['2', 'Act 3']]),
    section('No background yet', h('p', null, `Add public/art/scenes/${id}/background.webp. Until then it borrows "${scene.fallback}", with that act's colour wash.`))];
  const layers = SCENE_LAYERS.map(l => {
    const v = (scene.layers[l] = sceneLayer(id, l)), there = hasArt(`scenes/${id}/${l}`), drift = v.drift;
    return section(`${there ? '●' : '○'} ${l}`, ...(there ? [
      slide('Depth %', v, 'depth', 0, 6, 0.1, redraw), slide('Opacity', (v.opacity ??= 1, v), 'opacity', 0, 1, 0.05, redraw),
      tick('Drifts', !!drift, on => { if (on) v.drift = { x: 2, y: 0, seconds: 20 }; else delete v.drift; draw(); }),
      ...(drift ? [slide('Across %', drift, 'x', -100, 100, 0.5, redraw), slide('Up and down %', drift, 'y', -10, 10, 0.5, redraw), slide('Seconds', drift, 'seconds', 2, 240, 1, redraw), tick('Scrolls forever', !!drift.tile, on => { drift.tile = on; redraw(); })] : []),
      tick('Pulses', !!v.pulse, on => { if (on) v.pulse = { to: 0.4, seconds: 6 }; else delete v.pulse; draw(); }), ...(v.pulse ? [slide('Fades to', v.pulse, 'to', 0, 1, 0.05, redraw), slide('Seconds', v.pulse, 'seconds', 0.5, 30, 0.5, redraw)] : []),
      h('label.wide', null, 'Blend', h('select', { onchange: (e: Event) => { v.blend = (e.target as HTMLSelectElement).value; redraw(); } }, ...['normal', 'screen', 'multiply', 'overlay', 'soft-light'].map(b => h('option', { selected: b === (v.blend ?? 'normal') }, b)))),
    ] : [h('p', null, `Add public/art/scenes/${id}/${l}.png or .webp`)]));
  });
  return [choose('Scene', 'scene', scenes), choose('Enemy', 'against', foes), tick('Hide the fighters', pick.empty === '1', on => { pick.empty = on ? '1' : ''; draw(); }), h('p', null, 'Move the pointer over the scene to see its depth.'), ...layers,
    section('Floating particles', h('label.wide', null, 'Kind', h('select', { onchange: (e: Event) => { const n = (e.target as HTMLSelectElement).value; if (n) scene.particles = { emitter: n, rate: 6 }; else delete scene.particles; draw(); } }, h('option', { value: '' }, 'None'), ...Object.keys(EFFECTS.emitters).map(n => h('option', { value: n, selected: scene.particles?.emitter === n }, n)))),
      ...(scene.particles ? [slide('Per second', scene.particles, 'rate', 0, 60, 1, () => {})] : [])),
    section('Keep it', saver('Save scenes', 'scenes', () => ({ ...SCENES, scenes: Object.fromEntries(Object.entries(SCENES.scenes).map(([k, s]) => [k, { ...s, layers: Object.fromEntries(Object.entries(s.layers).map(([l, v]) => [l, differs(v as never, SCENES.default[l as 'background'] as never)]).filter(([, v]) => Object.keys(v as object).length)) }])) })))];
}

// ---------------------------------------------------------------- cards

function cardTab() {
  const layout = pick.layout!, up = pick.up === '1', shown = CARD_LIST.filter(c => (!pick.element || ELEMENT_KEYS[c.element] === pick.element) && (!pick.rarity || c.rarity === pick.rarity));
  scenery();
  const face = (id: string, cls = '') => { const c = cardShown({ id, up }, layout); if (cls) c.className += ` ${cls}`; return c; }, id = pick.card!;
  stage.append(h('div.cards', null, h('div.large', null, face(id)), h('div.large', null, face(id, 'show-info')), face(id, 'dear'), face(id, 'nav-on'), ...shown.map(c => face(c.id))));
  return [choose('Layout', 'layout', Object.keys(LAYOUTS).map(l => [l, l])), choose('Card', 'card', cards), tick('Upgraded', up, on => { pick.up = on ? '1' : ''; draw(); }),
    choose('Element', 'element', [['', 'All'], ...ELEMENT_KEYS.map(e => [e, e] as [string, string])]), choose('Rarity', 'rarity', [['', 'All'], ...['starter', 'common', 'rare', 'junk'].map(r => [r, r] as [string, string])]), choose('Scene', 'scene', scenes),
    h('p', null, 'First row: at rest, pointed at, too expensive, selected by keyboard or controller. Below: every card.'), h('p', null, 'Layouts are in src/ui/cardLayouts.ts, their styles in src/ui/styles/cards.css.'),
    section('Keep it', saver(`Use "${layout}" in the game`, 'interface', () => Object.assign(INTERFACE, { cardLayout: layout })))];
}

// ---------------------------------------------------------------- effects

function effects() {
  scenery();
  const f = fighters('exile', pick.foe2 ? [pick.foe1!, pick.foe2] : [pick.foe1!]), card = pick.card!, { element, damage } = stats({ id: card, up: false }), slot = pick.foe2 ? Number(pick.on) : 0, amount = () => Number(pick.amount);
  const show = (c: Cue) => { f.show(c); setTimeout(() => { if (c.t !== 'fall' && c.t !== 'end') f.rest(); }, 700); };
  const play = () => { f.show({ t: 'cast', card, element, strikes: damage > 0, at: [slot] }); setTimeout(() => { f.show({ t: 'impact', who: slot, amount: amount(), element, card }); f.show({ t: 'reaction', who: slot, name: pick.reaction!, element }); setTimeout(() => f.rest(), TIMING.settle + 300); }, TIMING.hit); };
  const attack = (n: number) => { f.show({ t: 'lunge', who: slot, blocked: !n }); setTimeout(() => { f.show({ t: 'impact', who: 'hero', amount: n }); setTimeout(() => f.rest(), TIMING.lungeRest); }, TIMING.lungeHit); };
  const sheet = EFFECTS.sheets[pick.sheet!]!, p = f.spots[slot]!.fighter;
  return [
    choose('Card', 'card', cards), choose('Enemy', 'foe1', foes), choose('Second enemy', 'foe2', [['', 'None'], ...foes]), pick.foe2 ? choose('Aim at', 'on', [['0', 'Left'], ['1', 'Right']]) : null, choose('Scene', 'scene', scenes),
    choose('Reaction', 'reaction', [['', 'None'], ...['Resonance', ...Object.values(REACTIONS).map(r => r.name)].map((r): [string, string] => [r, r])]),
    slide('Damage', pick as unknown as { amount: number }, 'amount', 0, 60, 1, remember),
    section('Whole moments', buttons([['Play the card', play], ['Finisher', () => show({ t: 'cast', card: HEROES[FIRST_HERO]!.finisher.look, element: stats({ id: HEROES[FIRST_HERO]!.finisher.look, up: false }).element, strikes: true, at: f.spots.map((_, i) => i), amount: amount(), move: 'finisher' })], ['Enemy attacks', () => attack(amount())], ['Attack is blocked', () => attack(0)]])),
    section('Single cues', buttons([['burn', () => show({ t: 'burn', who: slot, amount: 6 })], ['freeze', () => show({ t: 'freeze', who: slot })], ['gain Block', () => show({ t: 'gainBlock', amount: 8 })], ['power card', () => show({ t: 'empower', element })], ['heal', () => show({ t: 'heal', who: 'hero', amount: 4 })], ['enrage', () => show({ t: 'enrage', who: slot })], ['rebirth', () => show({ t: 'rebirth', who: slot })], ['saved', () => show({ t: 'saved' })], ['high tide', () => show({ t: 'wave', element: TIDES[0]!.mark, art: TIDES[0]!.art })], ['enemy falls', () => { f.show({ t: 'end', who: slot }); setTimeout(draw, TIMING.end + 400); }], ['hero falls', () => { f.show({ t: 'end', who: 'hero' }); setTimeout(draw, TIMING.end + 400); }]])),
    section('Sprite sheet', choose('Sheet', 'sheet', Object.keys(EFFECTS.sheets).map(s => [s, `${hasArt(`fx/${s}`) ? '●' : '○'} ${s}`])), hasArt(`fx/${pick.sheet!}`) ? null : h('p', null, `Add public/art/fx/${pick.sheet}.png or .webp`),
      slide('Columns', sheet, 'cols', 1, 8, 1, () => {}), slide('Rows', sheet, 'rows', 1, 8, 1, () => {}), slide('Frames', sheet, 'frames', 1, 64, 1, () => {}), slide('Per second', sheet, 'fps', 1, 60, 1, () => {}), slide('Size %', sheet, 'size', 4, 80, 1, () => {}),
      buttons([['Play', () => { const at = p.point('chest'); void f.vfx.sheet(pick.sheet!, at.x, at.y); }]])),
    section('Cue settings', choose('Cue', 'cue', [...new Set([...CUES, ...Object.keys(EFFECTS.cues)])].map(c => [c, c])), text(EFFECTS.cues, pick.cue!, () => {}), buttons([['Add for this card', () => { const k = `${pick.cue!.split('.')[0]}.${card}`; EFFECTS.cues[k] ??= {}; pick.cue = k; draw(); }], ['Add for its element', () => { const k = `${pick.cue!.split('.')[0]}.${ELEMENT_KEYS[element]}`; EFFECTS.cues[k] ??= {}; pick.cue = k; draw(); }]])),
    section('Particles', choose('Kind', 'emitter', Object.keys(EFFECTS.emitters).map(e => [e, e])), text(EFFECTS.emitters, pick.emitter!, () => {}), buttons([['Play', () => void f.vfx.burst(pick.emitter!, p.point('chest'), element)]])),
    section('Timing, in milliseconds', ...(Object.keys(TIMING) as (keyof typeof TIMING)[]).map(k => slide(k, TIMING, k, 0, k.startsWith('intro') ? 8000 : 2000, 5, () => {}))),
    section('Keep it', h('div.row', null, saver('Save effects', 'effects', () => EFFECTS), saver('Save timing', 'timing', () => TIMING))),
  ];
}

// ---------------------------------------------------------------- battle

function battle() {
  const store = new Map<string, string>(), hand = pick.hand!.split(',');
  const a = (app = new App(stage, { getItem: k => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: k => void store.delete(k) }));
  const ids = [pick.foe1!, pick.foe2!].filter(Boolean).map(id => id === 'drowned-bride' ? 'heron-duel' : Object.values(ENEMIES).find(e => e.art === id && e.kind !== 'duel')!.id);
  FIGHTS.preview = { id: 'preview', name: 'Preview', act: 0, kind: 'normal', enemies: ids };
  const begin = () => {
    const run = newRun('PREVIEW', 7, {}), deck = [...hand, ...HEROES[FIRST_HERO]!.deck].map((id, uid) => ({ uid: 5000 + uid, id, up: false }));
    const combat = startCombat({ enemy: 'preview', hero: HEROES[pick.hero!] ? pick.hero : FIRST_HERO, hp: 200, maxHp: 200, deck, relics: [], seed: 7 });
    combat.hand = deck.slice(0, hand.length); combat.pile = deck.slice(hand.length);
    a.run = { ...run, hp: 200, maxHp: 200, act: Number(pick.act), deck, screen: { k: 'combat', combat } };
    a.show(new Battle(a, combat, { scene: pick.scene, hero: wave(pick.hero!) }));
  };
  // Only for this page: the Cards tab is what saves a layout for the game.
  INTERFACE.cardLayout = pick.layout!;
  // When the fight ends, start it again instead of moving on to rewards.
  a.go = () => begin();
  begin();
  const slot = (i: number) => h('select', { onchange: (e: Event) => { hand[i] = (e.target as HTMLSelectElement).value; pick.hand = hand.join(); draw(); } }, ...cards.map(([v, t]) => h('option', { value: v, selected: v === hand[i] }, t)));
  return [choose('Hero', 'hero', people), choose('Enemy', 'foe1', foes), choose('Second enemy', 'foe2', [['', 'None'], ...foes]), choose('Scene', 'scene', scenes), choose('Colour wash', 'act', [['0', 'Act 1 (none)'], ['1', 'Act 2'], ['2', 'Act 3']]),
    choose('Card layout', 'layout', Object.keys(LAYOUTS).map(l => [l, l])),
    section('Hand', ...hand.map((_, i) => slot(i))), section('Run it', buttons([['Start again', begin]])), h('p', null, 'This is the real battle, with 200 HP and no effect on saved runs. Mouse, keyboard and controller all work.')];
}

// ---------------------------------------------------------------- inventory

function inventory() {
  const all = [...ASSETS.values()], groups = [...new Set(all.map(a => a.group))], shown = all.filter(a => (pick.group === 'all' || a.group === pick.group) && (pick.only !== '1' || !hasArt(a.id)));
  const rows = shown.map(a => {
    const url = artUrl(a.id), state = h(`span${url ? '' : '.missing'}`, null, url ? '…' : `Missing (${a.need})`);
    if (url) void loadImage(a.id).then(im => (state.textContent = im ? (a.svg ? 'Ready' : `${im.naturalWidth}×${im.naturalHeight}`) : 'Cannot be read'));
    return h('tr', null, h('td', null, url ? h('img', { src: url, loading: 'lazy', alt: '' }) : null), h('td', null, h('b', null, a.id), h('br'), a.what), h('td', null, a.svg ? 'SVG' : `${a.w}×${a.h}`, h('br'), a.alpha ? 'transparent' : 'solid'), h('td', null, state));
  });
  stage.append(h('div.inventory', null, h('table', null, ...rows)));
  return [choose('Group', 'group', [['all', 'Everything'], ...groups.map(g => [g, g] as [string, string])]), tick('Only missing', pick.only === '1', on => { pick.only = on ? '1' : ''; draw(); }),
    ...groups.map(g => { const of = all.filter(a => a.group === g); return h('p', null, `${g}: ${of.filter(a => hasArt(a.id)).length} of ${of.length}`); })];
}

// ---------------------------------------------------------------- tabs

const TABS: Record<string, () => Kids> = { characters, environments, cards: cardTab, effects, battle, inventory };
function draw() {
  remember();
  const top = tools.scrollTop;
  clear();
  note.textContent = '';
  const kids = (TABS[pick.tab!] ?? characters)();
  tools.replaceChildren(h('h1', null, 'Vesperfall art playground'), buttons(Object.keys(TABS).map(t => [t, () => { pick.tab = t; tools.scrollTop = 0; draw(); }, t === pick.tab])), note, ...kids.filter(k => k !== null));
  tools.scrollTop = top;
}
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
listen({ command: (c, d) => { if (!typing()) app?.command(c, d); }, device: d => app?.device(d), fullscreen: () => {} });
draw();
Object.assign(window, { playground: { pick, draw, lookOf, EFFECTS, SCENES, TIMING, get app() { return app; }, get field() { return field; } } });
