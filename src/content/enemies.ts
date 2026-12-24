import type { EnemyDef, FightDef, Intent, Special, Trait } from '../core/types.ts';
import { ELEMENTS } from './elements.ts';

const HERON: Intent[] = [[16, 0], [10, 8], [26, 0], [14, 12], [22, 0]];
/** `rise` is what its attack gains every turn: fights start gently and turn deadly, so Block alone never wins. Bosses rise slowly, since their fights are long. */
type Row = [id: string, name: string, kind: EnemyDef['kind'], hp: number, rise: number, intents: Intent[], traits: Trait[]];

export const ACTS = ['The Drowned Shore', 'The Sunken Cloister', 'The Ashen Belfry'];

/** Every act has its own fights. Each enemy asks a different question of your deck. */
const acts: Row[][] = [
  [
    ['tide-acolyte', 'Tide Acolyte', 'normal', 130, 11, [[10, 0], [14, 0], [8, 8]], [{ t: 'remark', name: 'Drenched', cycle: [0], opens: 0 }]],
    ['candle-wretch', 'Candle Wretch', 'normal', 119, 8, [[8, 0], [8, 0], [24, 0]], [{ t: 'fizzle', name: 'Guttering' }]],
    ['barnacle-knight', 'Barnacle Knight', 'normal', 127, 8, [[9, 6], [14, 0], [11, 8]], [{ t: 'shell', name: 'Crusted', cap: 7 }]],
    ['gull-swarm', 'Gull Swarm', 'normal', 100, 15, [[6, 0], [10, 0], [6, 0, { grit: 1 }]], [{ t: 'restless', name: 'Frenzied', attack: 1 }]],
    ['powder-penitent', 'Powder Penitent', 'normal', 143, 5, [[7, 0], [10, 0], [42, 0]], [{ t: 'fuse', name: 'Lit Fuse', turns: 3 }]],
    ['glass-saint', 'Glass Saint', 'normal', 155, 11, [[9, 0], [11, 0], [8, 8]], [{ t: 'crack', name: 'Brittle', damage: 5 }]],
    ['drowned-page', 'Drowned Page', 'minor', 58, 6, [[5, 0], [6, 0], [5, 0]], [{ t: 'mend', name: 'Bandages', heal: 6 }]],
    ['harpooner', 'Harpooner', 'minor', 69, 7, [[8, 0], [5, 4], [11, 0]], [{ t: 'pierce', name: 'Barbed', attack: 4 }]],
    ['shield-squire', 'Shield Squire', 'minor', 73, 6, [[4, 6], [6, 4]], [{ t: 'guard', name: 'Shield Wall' }]],
    ['lamplighter', 'Lamplighter', 'minor', 58, 6, [[6, 0, { grow: 2 }], [9, 0]], []],
    ['sister-brine', 'Sister Brine', 'minor', 65, 6, [[5, 4], [8, 0], [6, 0]], [{ t: 'mourn', name: 'Grief', attack: 6 }]],
    ['sister-cinder', 'Sister Cinder', 'minor', 58, 8, [[6, 0], [5, 0], [9, 0]], [{ t: 'mourn', name: 'Grief', attack: 6 }]],
    ['drowned-duelist', 'Drowned Duelist', 'elite', 185, 11, [[8, 0], [12, 0], [9, 10]], [{ t: 'crack', name: 'Open Guard', damage: 5 }, { t: 'restless', name: 'Riposte', attack: 1 }]],
    ['bell-warden', 'Bell Warden', 'elite', 163, 10, [[9, 0], [8, 10], [15, 0]], [{ t: 'toll', name: 'Toll', attack: 4 }]],
    ['tithe-collector', 'Tithe Collector', 'elite', 153, 8, [[9, 0, { grit: 1 }], [12, 0], [8, 10, { grit: 2 }]], [{ t: 'thorns', name: 'Nailed Coat', damage: 2 }, { t: 'pierce', name: 'His Share', attack: 4 }]],
    ['drowned-bishop', 'Drowned Bishop', 'boss', 241, 13, [[9, 0, { grit: 1 }], [13, 0], [7, 14, { grow: 2 }], [16, 0]], [{ t: 'remark', name: 'Blessing', cycle: [0, 2] }]],
    ['lamprey-queen', 'Lamprey Queen', 'boss', 219, 11, [[6, 6], [10, 0], [8, 0, { grow: 2 }], [15, 0]], [{ t: 'leech', name: 'Blood-drinker' }, { t: 'pierce', name: 'Needle Teeth', attack: 5 }]],
  ],
  [
    ['wax-choir', 'Wax Choir', 'normal', 170, 20, [[10, 0], [14, 0], [8, 10]], [{ t: 'veil', name: 'Hush' }]],
    ['rust-templar', 'Rust Templar', 'normal', 144, 21, [[11, 10], [17, 0], [13, 8, { grow: 2 }]], [{ t: 'plate', name: 'Riveted', armour: 12 }]],
    ['salt-widow', 'Salt Widow', 'normal', 172, 20, [[12, 0], [9, 0, { sap: 1 }], [17, 0]], [{ t: 'grudge', name: 'Grudge', attack: 2 }]],
    ['ember-monk', 'Ember Monk', 'normal', 183, 17, [[10, 0], [13, 0], [19, 0]], [{ t: 'remark', name: 'Kindled', cycle: [1], opens: 1 }, { t: 'resist', name: 'Fireproof', element: 1 }]],
    ['tide-oracle', 'Tide Oracle', 'normal', 172, 22, [[10, 0], [13, 0], [17, 0]], [{ t: 'shift', name: 'Shifting Tide', cycle: [0, 1, 5, 2, 3, 4] }]],
    ['hollow-drummer', 'Hollow Drummer', 'normal', 202, 24, [[10, 0], [12, 8], [17, 0]], [{ t: 'crack', name: 'Split Drum', damage: 6 }, { t: 'restless', name: 'Drumroll', attack: 1 }]],
    ['choir-alto', 'Alto of Bone', 'minor', 97, 15, [[6, 0], [8, 0], [6, 8]], [{ t: 'bond', name: 'Unison' }]],
    ['choir-tenor', 'Tenor of Ash', 'minor', 97, 16, [[6, 8], [6, 0], [10, 0]], [{ t: 'bond', name: 'Unison' }]],
    ['gravedigger', 'Gravedigger', 'minor', 109, 11, [[7, 0], [10, 0], [6, 0, { grit: 1 }]], [{ t: 'thorns', name: 'Rusted Spade', damage: 2 }]],
    ['grave-hound', 'Grave Hound', 'minor', 69, 14, [[6, 0], [7, 0]], [{ t: 'mourn', name: 'Loyal', attack: 9 }]],
    ['living-reliquary', 'Living Reliquary', 'minor', 93, 8, [[4, 8], [6, 6]], [{ t: 'guard', name: 'Sanctuary' }]],
    ['sexton', 'The Sexton', 'minor', 89, 13, [[8, 0], [6, 0, { sap: 1 }], [12, 0]], [{ t: 'pierce', name: 'Long Spade', attack: 4 }]],
    ['abbess', 'The Abbess', 'minor', 159, 9, [[7, 8], [9, 0], [8, 0, { grow: 2 }]], [{ t: 'mend', name: 'Absolution', heal: 12 }]],
    ['thurifer', 'The Thurifer', 'minor', 146, 12, [[8, 0], [11, 0], [13, 0]], [{ t: 'remark', name: 'Incense', cycle: [1], opens: 1 }, { t: 'mourn', name: 'Devotion', attack: 8 }]],
    ['hollow-abbot', 'Hollow Abbot', 'elite', 251, 13, [[11, 0], [9, 14], [18, 0]], [{ t: 'smother', name: 'Smother' }, { t: 'pierce', name: 'Creed', attack: 6 }]],
    ['reef-colossus', 'Reef Colossus', 'elite', 238, 18, [[12, 8], [17, 0], [13, 0, { grow: 3 }]], [{ t: 'shell', name: 'Coral Hide', cap: 9 }, { t: 'weak', name: 'Cracked', element: 3 }]],
    ['choir-of-nine', 'Choir of Nine', 'boss', 257, 13, [[8, 0, { grit: 1 }], [11, 0], [7, 14, { sap: 1 }], [14, 0]], [{ t: 'veil', name: 'Silence' }, { t: 'restless', name: 'Crescendo', attack: 1 }]],
    ['candle-king', 'Candle King', 'boss', 180, 8, [[8, 0], [6, 12], [11, 0], [8, 0, { grow: 2 }]], [{ t: 'fizzle', name: 'Guttering' }, { t: 'rebirth', name: 'Relit', part: 0.4 }]],
  ],
  [
    ['storm-gargoyle', 'Storm Gargoyle', 'normal', 232, 20, [[15, 12], [20, 0], [16, 10]], [{ t: 'plate', name: 'Slate Skin', armour: 16 }, { t: 'resist', name: 'Grounded', element: 3 }]],
    ['ashen-heronling', 'Ashen Heronling', 'normal', 232, 29, [[17, 0], [19, 0], [24, 0]], [{ t: 'remark', name: 'Ash Fall', cycle: [1, 5] }]],
    ['faceless-saint', 'Faceless Saint', 'normal', 255, 21, [[16, 0], [13, 14], [22, 0]], [{ t: 'toll', name: 'Judgement', attack: 5 }]],
    ['abyssal-leech', 'Abyssal Leech', 'normal', 238, 18, [[14, 0], [16, 0], [15, 0, { grow: 3 }]], [{ t: 'leech', name: 'Blood-drinker' }, { t: 'pierce', name: 'Rows of Teeth', attack: 8 }]],
    ['cinder-reliquary', 'Cinder Reliquary', 'normal', 264, 12, [[19, 0], [21, 0], [22, 0], [86, 0]], [{ t: 'fuse', name: 'White Heat', turns: 4 }]],
    ['weeping-colossus', 'Weeping Colossus', 'normal', 246, 20, [[13, 0], [11, 14], [19, 0]], [{ t: 'shift', name: 'Turning Faces', cycle: [5, 3, 1, 4, 2, 0] }, { t: 'leech', name: 'Drinks Grief' }]],
    ['herald-rain', 'Herald of Rain', 'minor', 125, 16, [[9, 0], [11, 0], [9, 8]], [{ t: 'bond', name: 'One Storm' }, { t: 'mend', name: 'Soft Rain', heal: 10 }]],
    ['herald-thunder', 'Herald of Thunder', 'minor', 132, 20, [[10, 0], [9, 0], [17, 0]], [{ t: 'bond', name: 'One Storm' }]],
    ['ashwing-mother', 'Ashwing Mother', 'minor', 147, 18, [[10, 0], [13, 0], [8, 10]], [{ t: 'mourn', name: 'Fury', attack: 14 }]],
    ['ashwing-chick', 'Ashwing Chick', 'minor', 85, 16, [[5, 0, { grow: 2 }], [7, 0]], [{ t: 'pierce', name: 'Sharp Beak', attack: 4 }]],
    ['chained-penitent', 'Chained Penitent', 'minor', 134, 10, [[5, 8], [7, 8]], [{ t: 'guard', name: 'Takes the Blame' }]],
    ['inquisitor', 'The Inquisitor', 'minor', 132, 12, [[9, 0], [12, 0], [15, 0]], [{ t: 'toll', name: 'Accusation', attack: 4 }, { t: 'pierce', name: 'No Shelter', attack: 5 }]],
    ['sun-idol', 'Sun Idol', 'minor', 227, 14, [[14, 0], [11, 10], [17, 0]], [{ t: 'remark', name: 'Noon', cycle: [1], opens: 1 }, { t: 'bond', name: 'Eclipse' }]],
    ['moon-idol', 'Moon Idol', 'minor', 227, 14, [[11, 10], [15, 0], [13, 0]], [{ t: 'remark', name: 'Midnight', cycle: [2], opens: 2 }, { t: 'bond', name: 'Eclipse' }]],
    ['stained-seraph', 'Stained Seraph', 'elite', 306, 25, [[17, 0], [14, 16], [24, 0]], [{ t: 'veil', name: 'Radiance' }, { t: 'grudge', name: 'Wrath', attack: 3 }]],
    ['the-undertaker', 'The Undertaker', 'elite', 314, 11, [[11, 0, { grit: 2 }], [15, 0], [12, 12, { sap: 1 }]], [{ t: 'thorns', name: 'Coffin Nails', damage: 3 }, { t: 'pierce', name: 'Shallow Grave', attack: 5 }]],
    ['ash-heron', 'Ash Heron', 'boss', 521, 11, [[17, 0], [12, 12], [25, 0], [16, 16, { grit: 1 }], [23, 0]], [{ t: 'remark', name: 'Ashen Censer', cycle: [1, 5, 3] }, { t: 'enrage', name: 'Death Throes', attack: 5 }]],
  ],
];
const list: EnemyDef[] = acts.flatMap((rows, act) => rows.map(([id, name, kind, hp, rise, intents, traits]) => ({ id, name, kind, hp, rise, intents, traits, act, art: id })));
/** The original prototype fight, unchanged. */
list.push({ id: 'heron-duel', name: 'Ash Heron', kind: 'duel', hp: 215, art: 'ash-heron', rise: 0, ramp: 5, intents: HERON, traits: [] });

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map(e => [e.id, e]));

/** Two enemies at once. The first stands in front and acts first. */
const pairs: [id: string, name: string, act: number, kind: 'normal' | 'elite', enemies: [string, string]][] = [
  ['page-and-harpooner', 'Page and Harpooner', 0, 'normal', ['harpooner', 'drowned-page']],
  ['squire-and-lamplighter', 'Squire and Lamplighter', 0, 'normal', ['shield-squire', 'lamplighter']],
  ['salt-sisters', 'The Salt Sisters', 0, 'normal', ['sister-brine', 'sister-cinder']],
  ['bone-duet', 'The Bone Duet', 1, 'normal', ['choir-alto', 'choir-tenor']],
  ['digger-and-hound', 'Digger and Hound', 1, 'normal', ['grave-hound', 'gravedigger']],
  ['sexton-and-reliquary', 'Sexton and Reliquary', 1, 'normal', ['living-reliquary', 'sexton']],
  ['abbess-and-thurifer', 'Abbess and Thurifer', 1, 'elite', ['thurifer', 'abbess']],
  ['storm-heralds', 'The Storm Heralds', 2, 'normal', ['herald-thunder', 'herald-rain']],
  ['ashwing-nest', 'The Ashwing Nest', 2, 'normal', ['ashwing-chick', 'ashwing-mother']],
  ['the-trial', 'The Trial', 2, 'normal', ['chained-penitent', 'inquisitor']],
  ['eclipse', 'The Eclipse', 2, 'elite', ['sun-idol', 'moon-idol']],
];
/** Everything a map stop can hold: each full-strength enemy on its own, plus the pairs. */
export const FIGHTS: Record<string, FightDef> = Object.fromEntries([
  ...list.flatMap(e => e.kind === 'minor' ? [] : [{ id: e.id, name: e.name, act: e.act ?? 0, kind: e.kind, enemies: [e.id] }]),
  ...pairs.map(([id, name, act, kind, enemies]) => ({ id, name, act, kind, enemies })),
].map(f => [f.id, f]));
export const fightsFor = (act: number, kind: FightDef['kind']) => Object.values(FIGHTS).filter(f => f.act === act && f.kind === kind).map(f => f.id);

export function traitText(t: Trait): string {
  switch (t.t) {
    case 'resist': return `${ELEMENTS[t.element]} cards deal half damage.`;
    case 'weak': return `${ELEMENTS[t.element]} cards deal half as much again.`;
    case 'remark': return t.cycle.length === 1
      ? `Marks itself with ${ELEMENTS[t.cycle[0]!]} after each of its turns. Freeze stops it.`
      : `Marks itself after each of its turns: ${t.cycle.map(e => ELEMENTS[e]).join(', ')}, repeating. Freeze stops it.`;
    case 'fizzle': return 'A mixed reaction burns its mark away, so the next card starts fresh.';
    case 'shell': return `Cards that don't cause a mixed reaction deal at most ${t.cap} damage.`;
    case 'toll': return `Names one element each turn. Every card of that element adds ${t.attack} to its attack.`;
    case 'enrage': return `Below half health, attacks for ${t.attack} more.`;
    case 'thorns': return `Each card that hits it deals ${t.damage} damage to you. Block helps.`;
    case 'veil': return 'The first card each turn deals no damage. Its mark and Block still count.';
    case 'grudge': return `Each Resonance raises its attack by ${t.attack} for the whole fight.`;
    case 'restless': return `Every card you play adds ${t.attack} to its attack this turn.`;
    case 'plate': return `Starts with ${t.armour} armour, and its armour never wears off. Melt removes it all.`;
    case 'leech': return 'Heals for the damage you fail to block.';
    case 'smother': return 'Mixed reactions rest for two turns instead of one.';
    case 'fuse': return `Every ${t.turns === 3 ? 'third' : 'fourth'} turn it lets go of everything at once. Watch the countdown.`;
    case 'crack': return `Each mixed reaction you trigger makes every later hit this turn deal ${t.damage} more.`;
    case 'shift': return 'Cards of one element deal half damage. The element changes every turn.';
    case 'pierce': return `${t.attack} of its attack goes straight through Block.`;
    case 'guard': return 'While it stands, the other enemy takes half damage.';
    case 'bond': return 'A mark left on either enemy lands on both.';
    case 'mourn': return `If the other enemy dies first, attacks for ${t.attack} more.`;
    case 'mend': return `Heals the other enemy for ${t.heal} after it attacks. Freeze stops it.`;
    case 'rebirth': return `The first time it falls, it returns with ${Math.round(t.part * 100)}% health.`;
  }
}
export function specialText(s: Special): string {
  return [
    s.grit ? `Adds ${s.grit} Sea Grit to your discard pile.` : '', s.grow ? `Gains ${s.grow} attack for the fight.` : '',
    s.heal ? `Heals ${s.heal}.` : '', s.sap ? `Takes ${s.sap} action from your next turn.` : '',
  ].filter(Boolean).join(' ');
}
