// Which music plays where, and how each enemy sounds when it attacks. Plain data: nothing here touches the browser.
import { FIGHTS } from '../content/enemies.ts';
import type { Run, Screen } from '../core/run.ts';

/** Length of each loop in seconds. The files hold half a second (the sea: a quarter) of the loop again on both sides, so they can repeat without a gap. */
export const LOOPS = { map: 96, calm: 96, battle: 80, elite: 72.96, boss: 128 * 60 / 76, sea: 32 } as const;
export type Track = Exclude<keyof typeof LOOPS, 'sea'>;
/** The same piece in two versions: they swap in step, in the middle of a phrase. */
export const IN_STEP: Track[] = ['map', 'calm'];

/** Every sound is public/sound/<name>.mp3. They are made by tools/audio. */
export const SOUNDS = [
  'move', 'pick', 'deny', 'keep', 'draw', 'step', 'gold', 'upgrade',
  'cast-water', 'cast-fire', 'cast-ice', 'cast-lightning', 'cast-wind', 'cast-earth',
  'hit-water', 'hit-fire', 'hit-ice', 'hit-lightning', 'hit-wind', 'hit-earth',
  'resonance', 'vaporize', 'freeze', 'conduction', 'mist', 'mudslide', 'melt', 'overload', 'wildfire', 'magma', 'shatter', 'blizzard', 'permafrost', 'tempest', 'grounding', 'sandstorm',
  'swing-blade', 'swing-heavy', 'swing-creature', 'swing-spell',
  'end-turn', 'hurt', 'block', 'burn', 'mend', 'enrage', 'bell', 'fall', 'win', 'lose',
  'heavy', 'crush', 'guard', 'link', 'pearl', 'reveal',
] as const;
export type Sound = typeof SOUNDS[number];

const swings = {
  blade: 'net-mender drowned-page harpooner shield-squire drowned-duelist gravedigger sexton the-undertaker',
  heavy: 'barnacle-knight bell-warden tithe-collector rust-templar hollow-drummer living-reliquary reef-colossus storm-gargoyle weeping-colossus chained-penitent inquisitor sun-idol moon-idol cinder-reliquary',
  creature: 'gull-swarm chapel-crab funeral-horse lamprey-queen grave-hound ashen-heronling abyssal-leech ashwing-mother ashwing-chick ash-heron',
  spell: 'tide-acolyte candle-wretch powder-penitent glass-saint lamplighter sister-brine sister-cinder drowned-bishop wax-choir salt-widow ember-monk tide-oracle choir-alto choir-tenor abbess thurifer hollow-abbot choir-of-nine candle-king faceless-saint herald-rain herald-thunder stained-seraph',
};
/** Enemy art id -> the kind of attack it sounds like. */
export const SWINGS: Record<string, keyof typeof swings> = Object.fromEntries(Object.entries(swings).flatMap(([kind, ids]) => ids.split(' ').map(id => [id, kind as keyof typeof swings])));

const FOR: Record<Screen['k'], Track | null> = { map: 'map', reward: 'map', event: 'map', pick: 'map', shop: 'calm', rest: 'calm', combat: 'battle', end: 'map' };
/** The music for where the run is now. No run means the title or the Lighthouse. Null is silence. */
export function trackFor(run: Pick<Run, 'screen'> | null): Track | null {
  const s = run?.screen;
  if (!s) return 'map';
  if (s.k === 'combat') { const { kind } = FIGHTS[s.combat.fight]!; return kind === 'elite' || kind === 'boss' ? kind : 'battle'; }
  // Choosing a card to remove or improve belongs to the place you came from.
  if (s.k === 'pick' && s.back) return trackFor({ screen: s.back });
  return s.k === 'end' && !s.won ? null : FOR[s.k];
}
