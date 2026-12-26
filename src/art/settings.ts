// Typed access to the JSON files. The objects are live: the playground changes them while the game code reads them.
import battlefield from './settings/battlefield.json' with { type: 'json' };
import effects from './settings/effects.json' with { type: 'json' };
import fighters from './settings/fighters.json' with { type: 'json' };
import interfaceJson from './settings/interface.json' with { type: 'json' };
import scenes from './settings/scenes.json' with { type: 'json' };
import timing from './settings/timing.json' with { type: 'json' };
import type { Battlefield, EffectSettings, FighterLook, FighterSettings, Interface, LayerLook, SceneLayer, SceneSettings, Timing } from './types.ts';

export const FIELD = battlefield as Battlefield;
export const EFFECTS = effects as unknown as EffectSettings;
export const FIGHTERS = fighters as unknown as FighterSettings;
export const INTERFACE = interfaceJson as Interface;
export const SCENES = scenes as unknown as SceneSettings;
export const TIMING = timing as Timing;

const looks = new Map<string, FighterLook>();
/** One fighter's full settings: its own on top of the defaults. */
export function lookOf(id: string): FighterLook {
  let l = looks.get(id);
  if (!l) {
    const base = structuredClone(FIGHTERS.default), own = structuredClone(FIGHTERS[id] ?? {});
    looks.set(id, (l = { ...base, ...own, points: { ...base.points, ...own.points }, idle: { ...base.idle, ...own.idle } }));
  }
  return l;
}
export const sceneLayer = (scene: string, layer: SceneLayer): LayerLook => ({ ...SCENES.default[layer], ...SCENES.scenes[scene]?.layers[layer] });
export const ELEMENT_KEYS = ['water', 'fire', 'ice', 'lightning', 'wind', 'earth'] as const;
/** The pictures only heroes have: an attack for each element, one for cards that spend the meter, and the finisher with what comes before it.
 * Without one, an attack shows `attack` and `windup` shows `idle`. */
export const MOVES = [...ELEMENT_KEYS.map(e => `attack-${e}` as const), 'attack-spend', 'windup', 'attack-finisher'] as const;
