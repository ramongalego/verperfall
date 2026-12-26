// Every image the game can use, in one typed list. docs/ASSET_INVENTORY.md is generated from it by `npm run art`.
// An asset's id is its path inside public/art/ without the extension, so either .webp or .png works and code never changes.
import { CARD_LIST } from '../content/cards.ts';
import { ENEMIES } from '../content/enemies.ts';
import { EVENTS } from '../content/events.ts';
import { HEROES } from '../content/heroes.ts';
import { UPGRADES } from '../content/lighthouse.ts';
import { RELIC_LIST } from '../content/relics.ts';
import { TIDES } from '../content/tides.ts';
import type { EnemyDef } from '../core/types.ts';
import { EFFECTS, ELEMENT_KEYS, lookOf, MOVES, SCENES } from './settings.ts';
import { POSES, SCENE_LAYERS, type Pose, type SceneLayer, type Stance } from './types.ts';

export type AssetId = `cards/${string}` | `fighters/${string}/${string}` | `scenes/${string}/${string}` | `relics/${string}` | `icons/${string}` | `ui/${string}` | `fx/${string}` | `lighthouse/${string}` | `portraits/${string}` | `events/${string}`;
/** must: the game shows a stand-in without it. should: visibly better with it. could: extra polish, nothing looks missing. */
export type Need = 'must' | 'should' | 'could';
export interface Asset { id: AssetId; group: string; what: string; w: number; h: number; alpha: boolean; need: Need; svg?: boolean }

const poseText: Record<Pose, string> = { idle: 'standing ready', attack: 'mid-strike', hit: 'struck, recoiling', defence: 'braced behind a guard', death: 'falling, last moment' };
const poseNeed: Record<Pose, Need> = { idle: 'must', attack: 'should', hit: 'should', defence: 'could', death: 'could' };
const layerText: Record<SceneLayer, string> = { background: 'far background, fills the screen', midground: 'nearer shapes, behind the fighters', atmosphere: 'mist, rain or light, joins left to right', foreground: 'framing shapes in front of the fighters, keep the middle clear' };

const role = (e: EnemyDef) => `${e.kind === 'normal' ? 'enemy' : e.kind === 'minor' ? 'small enemy, only seen in pairs' : e.kind}, act ${e.act! + 1}`;
export const PLAYER_IDS: readonly string[] = ['ren', 'exile', 'saint', 'widow', 'penitent'];
export const FIGHTER_LIST = [
  ...PLAYER_IDS.slice(1).map(id => ({ id, name: 'The ' + id[0]!.toUpperCase() + id.slice(1), w: 1024, about: id === 'exile' ? 'starter' : 'reserved for unlock' })),
  { id: 'drowned-bride', name: 'Drowned Bride', w: 1536, about: 'practice duel appearance' },
  { id: 'ren', name: 'Ren', w: 1024, about: 'legacy reference' },
  ...Object.values(ENEMIES).filter(e => e.kind !== 'duel' && !e.form)
    .map(e => ({ id: e.art, name: e.name, w: e.kind === 'boss' ? 1536 : 1024, about: `${role(e)}${e.traits.length ? `, traits: ${e.traits.map(t => t.name).join(', ')}` : ''}` })),
];

const wideAttacks = new Set(['drowned-duelist', 'exile', 'gull-swarm', 'harpooner', 'lamplighter', 'sister-cinder', 'tide-acolyte', 'tithe-collector']);
const list: Asset[] = [
  ...FIGHTER_LIST.flatMap(f => {
    const look = lookOf(f.id), layers = Object.entries(look.layers);
    const hero = HEROES[f.id], own = hero ? MOVES.map(p => ({ p: p as Stance, need: 'should' as Need, text: p === 'windup' ? `gathering everything for ${hero.finisher.name}` : p === 'attack-finisher' ? `mid-strike, ${hero.finisher.name}` : p === 'attack-spend' ? `mid-strike with a card that spends every ${hero.rule.unit}` : `mid-strike with a card of ${p.slice(7)}` })) : [];
    return [...POSES.map(p => ({ p: p as Stance, text: poseText[p], need: poseNeed[p] })), ...own].flatMap(({ p, text, need }): Asset[] => {
      const s = look.sheets[p], size = { w: ((p.startsWith('attack') || p === 'windup') && wideAttacks.has(f.id) ? 1536 : f.w) * (s?.cols ?? 1), h: 1024 * (s?.rows ?? 1), alpha: true, group: 'Fighters' };
      return [
        { id: `fighters/${f.id}/${p}`, what: `${f.name} (${f.about}), ${text}${s ? `, ${s.frames} frames` : ''}`, need, ...size },
        ...(p === 'idle' ? layers.map(([l]): Asset => ({ id: `fighters/${f.id}/${p}-${l}`, what: `${f.name}, only the ${l}, on the same canvas as ${p}`, need: 'could', ...size })) : []),
      ];
    });
  }),
  ...Object.values(HEROES).map((x): Asset => ({ id: `portraits/${x.id}`, group: 'Portraits', what: `The ${x.name} from the chest up, on the hero screen: large on the left, and only the face in the row below`, w: 1024, h: 1536, alpha: false, need: 'should' })),
  ...Object.values(EVENTS).map((e): Asset => ({ id: `events/${e.id}`, group: 'Events', what: `${e.name}, ${e.act == null ? 'any act' : `act ${e.act + 1}`}${e.hero ? `, only for the ${HEROES[e.hero]!.name}` : ''}`, w: 1024, h: 1536, alpha: false, need: 'should' })),
  ...CARD_LIST.map((c): Asset => ({ id: `cards/${c.id}`, group: 'Cards', what: `${c.name}, ${ELEMENT_KEYS[c.element]}, ${c.rarity}`, w: 1024, h: 1536, alpha: false, need: 'must' })),
  ...Object.entries(SCENES.scenes).flatMap(([id, s]) => SCENE_LAYERS.map((l): Asset => ({ id: `scenes/${id}/${l}`, group: 'Scenes', what: `${s.name}: ${layerText[l]}`, w: 2560, h: 1600, alpha: l !== 'background', need: l === 'background' ? 'must' : 'could' }))),
  ...RELIC_LIST.map((r): Asset => ({ id: `relics/${r.id}`, group: 'Relics', what: `${r.name}: ${r.text}`, w: 256, h: 256, alpha: true, need: 'must' })),
  ...ELEMENT_KEYS.map((e): Asset => ({ id: `icons/${e}`, group: 'Icons', what: `Element: ${e}`, w: 24, h: 24, alpha: true, need: 'must', svg: true })),
  ...Object.entries({ attack: 'Enemy will attack, damage', block: 'Block and armour', draw: 'Draw cards', burn: 'Burn', heal: 'Heal', close: 'Close a window',
    grow: 'Enemy gathers strength', wait: 'Enemy winds up for next turn', curse: 'Enemy adds a dead card to your deck', sap: 'Enemy takes an action from you',
    cycle: 'Rule: marks itself every turn', snuff: 'Rule: reactions burn its mark away', shell: 'Rule: only reactions hit hard', frenzy: 'Rule: every card makes it angrier', crack: 'Rule: reactions make later hits stronger',
    mend: 'Rule: heals the other enemy', pierce: 'Rule: goes through Block', ward: 'Rule: protects the other enemy', grief: 'Rule: stronger once the other is dead', bell: 'Rule: names an element', thorns: 'Rule: hurts whoever hits it',
    leech: 'Rule: heals from your wounds', fury: 'Rule: stronger below half health', veil: 'Rule: the first card does nothing', grudge: 'Rule: remembers repeated elements', plate: 'Rule: armour stays', smother: 'Rule: reactions work once a turn',
    fuse: 'Rule: counts down to a huge attack', bond: 'Rule: two enemies share marks', rebirth: 'Rule: comes back once', dull: 'State: its next attack is weaker', lock: 'A hero you have not unlocked', deck: 'Button: your deck', reactions: 'Button: all reactions', menu: 'Button: menu',
    'map-fight': 'Map: fight', 'map-elite': 'Map: elite', 'map-rest': 'Map: rest', 'map-event': 'Map: event', 'map-shop': 'Map: merchant', 'map-boss': 'Map: boss' })
    .map(([id, what]): Asset => ({ id: `icons/${id}`, group: 'Icons', what, w: 24, h: 24, alpha: true, need: 'must', svg: true })),
  ...UPGRADES.map((u): Asset => ({ id: `icons/light-${u.id}`, group: 'Icons', what: `Lighthouse: ${u.name}, shown until its painting exists`, w: 24, h: 24, alpha: true, need: 'must', svg: true })),
  ...UPGRADES.map((u): Asset => ({ id: `lighthouse/${u.id}`, group: 'Lighthouse', what: `${u.name}: ${u.levels[0]!.text}. An object on its own, shown in a niche by candlelight`, w: 512, h: 512, alpha: true, need: 'should' })),
  { id: 'ui/logo', group: 'Interface', what: 'Title lettering. The title is plain text without it', w: 1600, h: 480, alpha: true, need: 'should' },
  ...['starter', 'common', 'rare', 'junk'].map((r): Asset => ({ id: `ui/card-frame-${r}`, group: 'Interface', what: `Card border, ${r} cards, open in the middle`, w: 1024, h: 1412, alpha: true, need: 'should' })),
  { id: 'ui/panel', group: 'Interface', what: 'Paper or metal texture behind windows and tooltips, joins on all sides', w: 1024, h: 1024, alpha: false, need: 'could' },
  ...Object.entries(EFFECTS.sheets).map(([id, s]): Asset => ({ id: `fx/${id}`, group: 'Effects', what: `Sprite sheet, ${s.frames} frames in ${s.cols} columns and ${s.rows} rows`, w: s.cols * 512, h: s.rows * 512, alpha: true, need: 'should' })),
  ...TIDES.filter(t => !!t).map((t): Asset => ({ id: `fx/${t.art}`, group: 'Effects', what: `${t.name}: one wave across the whole width, rising over the battlefield`, w: 1536, h: 1024, alpha: true, need: 'should' })),
  ...Object.keys(EFFECTS.overlays).map((id): Asset => ({ id: `fx/${id}`, group: 'Effects', what: `Full-screen overlay: ${id === 'rage' ? 'a boss turns desperate' : 'the hero survives a deadly hit'}`, w: 2560, h: 1600, alpha: true, need: 'could' })),
];
export const ASSETS: ReadonlyMap<AssetId, Asset> = new Map(list.map(a => [a.id, a]));
