import type { EnemyDef, FightDef, Intent, Special, Trait } from '../core/types.ts';
import { ELEMENTS } from './elements.ts';

const HERON: Intent[] = [[16, 0], [10, 8], [26, 0], [14, 12], [22, 0]];
/** Act 1 is about rhythm: every enemy has quiet turns, when you can go all out, and turns when it hits hard and you should defend. Its attacks only grow when it shows you so (`grow`), which is also what keeps Block alone from winning.
 *  Later acts still use the older way, `rise`: attack gained every turn. */
type Row = [id: string, name: string, kind: EnemyDef['kind'], hp: number, rise: number, intents: Intent[], traits: Trait[]];

export const ACTS = ['The Drowned Shore', 'The Sunken Cloister', 'The Ashen Belfry'];

/** Every act has its own fights. Each enemy asks a different question of your deck. */
const acts: Row[][] = [
  [
    ['tide-acolyte', 'Tide Acolyte', 'normal', 185, 0, [[0, 0, { grow: 9 }], [28, 0]], [{ t: 'remark', name: 'Drenched', cycle: [0], opens: 0 }]],
    ['candle-wretch', 'Candle Wretch', 'normal', 180, 0, [[18, 0], [0, 0], [60, 0, { grow: 6 }]], [{ t: 'brand', name: 'Hot Wax', element: 1 }]],
    ['barnacle-knight', 'Barnacle Knight', 'normal', 172, 0, [[0, 14], [35, 0, { grow: 9 }]], [{ t: 'shell', name: 'Crusted', cap: 7 }]],
    ['gull-swarm', 'Gull Swarm', 'normal', 155, 0, [[16, 0], [25, 0, { grow: 8 }], [0, 0, { grit: 2 }]], [{ t: 'restless', name: 'Frenzied', attack: 1 }]],
    ['powder-penitent', 'Powder Penitent', 'normal', 200, 0, [[20, 0], [0, 0], [66, 0, { grow: 6 }]], []],
    ['glass-saint', 'Glass Saint', 'normal', 220, 0, [[16, 0], [28, 0, { grow: 9 }], [0, 12]], [{ t: 'crack', name: 'Brittle', damage: 5 }]],
    ['drowned-page', 'Drowned Page', 'minor', 80, 0, [[0, 6], [13, 0, { grow: 4 }]], [{ t: 'mend', name: 'Bandages', heal: 6 }]],
    ['harpooner', 'Harpooner', 'minor', 96, 0, [[15, 0], [0, 0], [34, 0, { grow: 5 }]], [{ t: 'pierce', name: 'Barbed', attack: 4 }]],
    ['shield-squire', 'Shield Squire', 'minor', 100, 0, [[0, 10], [16, 0, { grow: 5 }]], [{ t: 'guard', name: 'Shield Wall' }]],
    ['lamplighter', 'Lamplighter', 'minor', 82, 0, [[16, 0, { grow: 6 }], [0, 0, { mark: 1 }]], []],
    ['sister-brine', 'Sister Brine', 'minor', 90, 0, [[12, 0], [0, 0, { mark: 0 }], [14, 0, { grow: 5 }]], [{ t: 'mourn', name: 'Grief', attack: 6 }]],
    ['sister-cinder', 'Sister Cinder', 'minor', 80, 0, [[10, 0], [0, 0, { grow: 6 }], [10, 0]], [{ t: 'mourn', name: 'Grief', attack: 6 }]],
    ['drowned-duelist', 'Drowned Duelist', 'elite', 300, 0, [[24, 0, { grow: 10 }], [0, 14], [38, 0]], [{ t: 'crack', name: 'Open Guard', damage: 5 }, { t: 'restless', name: 'Riposte', attack: 1 }]],
    ['bell-warden', 'Bell Warden', 'elite', 250, 0, [[0, 0, { sap: 1 }], [31, 0], [34, 0, { grow: 10 }]], [{ t: 'toll', name: 'Toll', attack: 4 }]],
    ['tithe-collector', 'Tithe Collector', 'elite', 210, 0, [[0, 0, { grit: 3 }], [28, 0], [25, 10, { grow: 8 }]], [{ t: 'thorns', name: 'Nailed Coat', damage: 2 }, { t: 'pierce', name: 'His Share', attack: 4 }]],
    ['drowned-bishop', 'Drowned Bishop', 'boss', 495, 0, [[0, 0, { grit: 2 }], [47, 0], [42, 0, { grow: 10 }]], [{ t: 'remark', name: 'Blessing', cycle: [0, 2] }, { t: 'second', name: 'Last Rites', becomes: 'drowned-bishop-2', text: 'At half HP, it changes: it marks itself only with Ice, and damage you don’t block leaves Water on you.' }]],
    ['lamprey-queen', 'Lamprey Queen', 'boss', 415, 0, [[26, 0], [0, 0, { grow: 12 }], [38, 0]], [{ t: 'leech', name: 'Blood-drinker' }, { t: 'pierce', name: 'Needle Teeth', attack: 5 }, { t: 'second', name: 'Torn Crown', becomes: 'lamprey-queen-2', text: 'At half HP, it changes: it stops healing and hits harder, but each reaction makes your later hits this turn deal 4 more.' }]],
  ],
  [
    ['wax-choir', 'Wax Choir', 'normal', 228, 16, [[17, 0], [21, 0], [15, 10]], [{ t: 'veil', name: 'Hush' }]],
    ['rust-templar', 'Rust Templar', 'normal', 194, 17, [[18, 10], [24, 0], [20, 8, { grow: 2 }]], [{ t: 'plate', name: 'Riveted', armour: 12 }]],
    ['salt-widow', 'Salt Widow', 'normal', 231, 16, [[19, 0], [16, 0, { sap: 1 }], [24, 0]], [{ t: 'grudge', name: 'Grudge', attack: 2 }]],
    ['ember-monk', 'Ember Monk', 'normal', 246, 13, [[17, 0], [20, 0], [26, 0]], [{ t: 'remark', name: 'Kindled', cycle: [1], opens: 1 }, { t: 'resist', name: 'Fireproof', element: 1 }]],
    ['tide-oracle', 'Tide Oracle', 'normal', 231, 18, [[17, 0], [20, 0], [24, 0]], [{ t: 'shift', name: 'Shifting Tide', cycle: [0, 1, 5, 2, 3, 4] }]],
    ['hollow-drummer', 'Hollow Drummer', 'normal', 271, 20, [[17, 0], [19, 8], [24, 0]], [{ t: 'crack', name: 'Split Drum', damage: 6 }, { t: 'restless', name: 'Drumroll', attack: 1 }]],
    ['choir-alto', 'Alto of Bone', 'minor', 130, 12, [[11, 0], [13, 0], [11, 8]], [{ t: 'bond', name: 'Unison' }]],
    ['choir-tenor', 'Tenor of Ash', 'minor', 130, 13, [[11, 8], [11, 0], [15, 0]], [{ t: 'bond', name: 'Unison' }]],
    ['gravedigger', 'Gravedigger', 'minor', 147, 8, [[12, 0], [15, 0], [11, 0, { grit: 1 }]], [{ t: 'thorns', name: 'Rusted Spade', damage: 2 }]],
    ['grave-hound', 'Grave Hound', 'minor', 93, 11, [[11, 0], [12, 0]], [{ t: 'mourn', name: 'Loyal', attack: 9 }]],
    ['living-reliquary', 'Living Reliquary', 'minor', 125, 5, [[9, 8], [11, 6]], [{ t: 'guard', name: 'Sanctuary' }]],
    ['sexton', 'The Sexton', 'minor', 120, 10, [[13, 0], [11, 0, { sap: 1 }], [17, 0]], [{ t: 'pierce', name: 'Long Spade', attack: 4 }]],
    ['abbess', 'The Abbess', 'minor', 214, 6, [[12, 8], [14, 0], [13, 0, { grow: 2 }]], [{ t: 'mend', name: 'Absolution', heal: 12 }]],
    ['thurifer', 'The Thurifer', 'minor', 196, 9, [[13, 0], [16, 0], [18, 0]], [{ t: 'remark', name: 'Incense', cycle: [1], opens: 1 }, { t: 'mourn', name: 'Devotion', attack: 8 }]],
    ['hollow-abbot', 'Hollow Abbot', 'elite', 337, 10, [[17, 0], [15, 14], [24, 0]], [{ t: 'smother', name: 'Smother' }, { t: 'pierce', name: 'Creed', attack: 6 }]],
    ['reef-colossus', 'Reef Colossus', 'elite', 320, 15, [[18, 8], [23, 0], [19, 0, { grow: 3 }]], [{ t: 'shell', name: 'Coral Hide', cap: 9 }, { t: 'weak', name: 'Cracked', element: 3 }]],
    ['choir-of-nine', 'Choir of Nine', 'boss', 357, 10, [[14, 0, { grit: 1 }], [17, 0], [13, 14, { sap: 1 }], [20, 0]], [{ t: 'veil', name: 'Silence' }, { t: 'restless', name: 'Crescendo', attack: 1 }]],
    ['candle-king', 'Candle King', 'boss', 250, 5, [[14, 0], [12, 12], [17, 0], [14, 0, { grow: 2 }]], [{ t: 'fizzle', name: 'Guttering' }, { t: 'rebirth', name: 'Relit', part: 0.4 }]],
  ],
  [
    ['storm-gargoyle', 'Storm Gargoyle', 'normal', 333, 16, [[24, 12], [29, 0], [25, 10]], [{ t: 'plate', name: 'Slate Skin', armour: 16 }, { t: 'resist', name: 'Grounded', element: 3 }]],
    ['ashen-heronling', 'Ashen Heronling', 'normal', 333, 25, [[26, 0], [28, 0], [33, 0]], [{ t: 'remark', name: 'Ash Fall', cycle: [1, 5] }]],
    ['faceless-saint', 'Faceless Saint', 'normal', 366, 17, [[25, 0], [22, 14], [31, 0]], [{ t: 'toll', name: 'Judgment', attack: 5 }]],
    ['abyssal-leech', 'Abyssal Leech', 'normal', 340, 14, [[23, 0], [25, 0], [24, 0, { grow: 3 }]], [{ t: 'leech', name: 'Blood-drinker' }, { t: 'pierce', name: 'Rows of Teeth', attack: 8 }]],
    ['cinder-reliquary', 'Cinder Reliquary', 'normal', 379, 8, [[28, 0], [30, 0], [31, 0], [95, 0]], [{ t: 'fuse', name: 'White Heat', turns: 4 }]],
    ['weeping-colossus', 'Weeping Colossus', 'normal', 353, 16, [[22, 0], [20, 14], [28, 0]], [{ t: 'shift', name: 'Turning Faces', cycle: [5, 3, 1, 4, 2, 0] }, { t: 'leech', name: 'Drinks Grief' }]],
    ['herald-rain', 'Herald of Rain', 'minor', 179, 13, [[15, 0], [17, 0], [15, 8]], [{ t: 'bond', name: 'One Storm' }, { t: 'mend', name: 'Soft Rain', heal: 10 }]],
    ['herald-thunder', 'Herald of Thunder', 'minor', 189, 17, [[16, 0], [15, 0], [23, 0]], [{ t: 'bond', name: 'One Storm' }]],
    ['ashwing-mother', 'Ashwing Mother', 'minor', 211, 15, [[16, 0], [19, 0], [14, 10]], [{ t: 'mourn', name: 'Fury', attack: 14 }]],
    ['ashwing-chick', 'Ashwing Chick', 'minor', 122, 13, [[11, 0, { grow: 2 }], [13, 0]], [{ t: 'pierce', name: 'Sharp Beak', attack: 4 }]],
    ['chained-penitent', 'Chained Penitent', 'minor', 192, 7, [[11, 8], [13, 8]], [{ t: 'guard', name: 'Takes the Blame' }]],
    ['inquisitor', 'The Inquisitor', 'minor', 189, 9, [[15, 0], [18, 0], [21, 0]], [{ t: 'toll', name: 'Accusation', attack: 4 }, { t: 'pierce', name: 'No Shelter', attack: 5 }]],
    ['sun-idol', 'Sun Idol', 'minor', 326, 11, [[20, 0], [17, 10], [23, 0]], [{ t: 'remark', name: 'Noon', cycle: [1], opens: 1 }, { t: 'bond', name: 'Eclipse' }]],
    ['moon-idol', 'Moon Idol', 'minor', 326, 11, [[17, 10], [21, 0], [19, 0]], [{ t: 'remark', name: 'Midnight', cycle: [2], opens: 2 }, { t: 'bond', name: 'Eclipse' }]],
    ['stained-seraph', 'Stained Seraph', 'elite', 439, 22, [[25, 0], [22, 16], [32, 0]], [{ t: 'veil', name: 'Radiance' }, { t: 'grudge', name: 'Wrath', attack: 3 }]],
    ['the-undertaker', 'The Undertaker', 'elite', 450, 8, [[19, 0, { grit: 2 }], [23, 0], [20, 12, { sap: 1 }]], [{ t: 'thorns', name: 'Coffin Nails', damage: 3 }, { t: 'pierce', name: 'Shallow Grave', attack: 5 }]],
    ['ash-heron', 'Ash Heron', 'boss', 868, 7, [[28, 0], [23, 12], [36, 0], [27, 16, { grit: 1 }], [34, 0]], [{ t: 'remark', name: 'Ashen Censer', cycle: [1, 5, 3] }, { t: 'enrage', name: 'Death Throes', attack: 5 }]],
  ],
];
const list: EnemyDef[] = acts.flatMap((rows, act) => rows.map(([id, name, kind, hp, rise, intents, traits]) => ({ id, name, kind, hp, rise, intents, traits, act, art: id })));
/** What bosses become at half health. What they gained in attack stays with them; their moves start from the top, with a quiet turn to take the change in. If the turn that just ended was quiet, that one counts as it. */
const forms: [id: string, of: string, rise: number, intents: Intent[], traits: Trait[]][] = [
  ['drowned-bishop-2', 'drowned-bishop', 0, [[0, 0, { mark: 0 }], [63, 0], [49, 12, { grow: 10 }]], [{ t: 'remark', name: 'Blessing', cycle: [2] }, { t: 'brand', name: 'Baptism', element: 0 }]],
  ['lamprey-queen-2', 'lamprey-queen', 0, [[0, 0], [56, 0], [40, 0, { grow: 10 }]], [{ t: 'crack', name: 'Torn Crown', damage: 4 }, { t: 'pierce', name: 'Needle Teeth', attack: 5 }]],
];
for (const [id, of, rise, intents, traits] of forms) { const { name, kind, hp, act, art } = list.find(e => e.id === of)!; list.push({ id, name, kind, hp, act, art, rise, intents, traits, form: true }); }
/** What some enemies say as the fight begins and as it ends, and bosses as they change. */
const LINES: Record<string, EnemyDef['lines']> = {
  'drowned-bishop': { open: 'Kneel, and be washed clean.', fall: 'Who will bless the tide now?' },
  'drowned-bishop-2': { open: 'Then I will baptize you myself.' },
  'lamprey-queen': { open: 'The sea let you go. I will not.', fall: 'Take the crown. I never asked for it.' },
  'lamprey-queen-2': { open: 'You broke my crown.' },
  'drowned-duelist': { open: 'On your guard. I have waited long enough.' },
  'bell-warden': { open: 'I count the living. There should only be one.' },
  'tithe-collector': { open: 'You left the sea without paying.' },
};
for (const e of list) if (LINES[e.id]) e.lines = LINES[e.id];
/** The color the scene takes on when a boss changes: ice for the Bishop, blood for the Queen. */
const TINTS: Record<string, EnemyDef['tint']> = { 'drowned-bishop-2': 2, 'lamprey-queen-2': 1 };
for (const e of list) if (TINTS[e.id] !== undefined) e.tint = TINTS[e.id];
/** Who they were before the sea came. */
const WAS: Record<string, string> = {
  'tide-acolyte': 'Carried seawater up to the abbey font, one bucket at a time.',
  'candle-wretch': 'The chapel kept a candle for every drowned sailor. The sailors came back for them.',
  'barnacle-knight': 'Swore to guard the shore until his captain returned.',
  'gull-swarm': 'They used to follow the fishing boats. The boats are gone.',
  'powder-penitent': 'Blew a hole in the sea wall to let the flood out. It let more in.',
  'glass-saint': 'A portrait of the saint, from one of the abbey windows.',
  'drowned-page': 'Learned to dress wounds from a book about ships.',
  'harpooner': 'Posted on the pier with orders to throw if anything came back up.',
  'shield-squire': 'Squire to the Barnacle Knight. He was told to hold the shield and wait.',
  'lamplighter': 'Lights the street lamps at dusk. The streets are underwater now.',
  'sister-brine': 'Her mother’s funeral was the last one held in town.',
  'sister-cinder': 'The younger sister. She has not spoken since the funeral.',
  'drowned-duelist': 'Won eleven duels, then challenged the sea for drowning his friend.',
  'bell-warden': 'Rang the flood bell until morning. The town thought it was for a wedding.',
  'tithe-collector': 'Collected the town’s tithe to the sea: one fish in ten, later one boat in ten.',
  'drowned-bishop': 'Led his followers onto the sand and promised that the sea would part.',
  'lamprey-queen': 'A net-mender’s daughter. The town crowned her to calm the sea.',
  // The Sunken Cloister. They knew. docs/LORE.md says what.
  'wax-choir': 'Novices who kept singing a forbidden verse. The abbey sealed their mouths with wax.',
  'rust-templar': 'The abbey smith. He riveted his own gauntlets shut.',
  'salt-widow': 'Stood on the sea wall every day, watching for one boat.',
  'ember-monk': 'Tended the funeral pyre and swallowed its last coal.',
  'tide-oracle': 'Warned the Abbot of the exact hour. He asked her for a different one.',
  'hollow-drummer': 'Played at processions, at weddings and at one execution.',
  'choir-alto': 'Promised to share a grave with the Tenor. She was buried alone.',
  'choir-tenor': 'Promised to share a grave with the Alto, then asked to be burned.',
  'gravedigger': 'The dead climb out faster than he can dig.',
  'grave-hound': 'Guards one grave. It is the Gravedigger’s own.',
  'living-reliquary': 'Built to hold the bones of the saint. It has been empty for years.',
  'sexton': 'Sold the saint’s finger bones to pilgrims. He sold nineteen.',
  'abbess': 'Knew what the Thurifer was hiding, and forgave him.',
  'thurifer': 'Burned incense in the crypt for a week to cover the smell of the sea.',
  'hollow-abbot': 'Had his cell walled up to keep out a sound.',
  'reef-colossus': 'Grew under the cloister and now holds up its roof.',
  'choir-of-nine': 'Nine of the abbey’s forty singers. They always stop before the last line.',
  'candle-king': 'The richest man in town. He bought every candle in the chapel.',
  // The Ashen Belfry.
  'storm-gargoyle': 'Carved to draw lightning away from the belfry.',
  'ashen-heronling': 'A young heron that rose from the ash too early.',
  'faceless-saint': 'Ordered by the abbey to replace the first saint. The face was never finished.',
  'abyssal-leech': 'Followed the warmth up from the sea floor.',
  'cinder-reliquary': 'Stores the heat of the belfry. A monk used to empty it every four hours.',
  'weeping-colossus': 'The town paid for it, so that it would do their mourning.',
  'herald-rain': 'Came to announce a storm that had already begun.',
  'herald-thunder': 'Travels with the Herald of Rain. Neither can leave until the storm breaks.',
  'ashwing-mother': 'Nests in the belfry because the ash is warm.',
  'ashwing-chick': 'Hatches every evening and has never learned to fly.',
  'chained-penitent': 'Stands trial in someone else’s place.',
  'inquisitor': 'Ran out of charges long ago. He keeps the court in session.',
  'sun-idol': 'Carved by people who wanted to remember noon.',
  'moon-idol': 'Carved by people who wanted to remember the night.',
  'stained-seraph': 'The west window of the abbey. The sun has been setting in it ever since.',
  'the-undertaker': 'Finished a coffin long ago for someone who has not died yet.',
  'ash-heron': 'Came to the belfry every evening to burn out. Now it cannot leave.',
};
for (const e of list) if (WAS[e.id]) e.was = WAS[e.id];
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
  ...list.flatMap(e => e.kind === 'minor' || e.form ? [] : [{ id: e.id, name: e.name, act: e.act ?? 0, kind: e.kind, enemies: [e.id] }]),
  ...pairs.map(([id, name, act, kind, enemies]) => ({ id, name, act, kind, enemies })),
].map(f => [f.id, f]));
export const fightsFor = (act: number, kind: FightDef['kind']) => Object.values(FIGHTS).filter(f => f.act === act && f.kind === kind).map(f => f.id);

/** How much harder attacks hit while an element is on you. */
export const BRANDED = 5;
export const BRAND_TEXT = `You take ${BRANDED} more damage from attacks until you play a card with Block. If that card is another element, it also counts as a reaction.`;
/** `kind` matters for bosses, which Freeze never stops. */
export function traitText(t: Trait, kind?: EnemyDef['kind']): string {
  const stops = kind === 'boss' ? '' : ' Freeze stops it.';
  switch (t.t) {
    case 'resist': return `${ELEMENTS[t.element]} cards deal half damage.`;
    case 'weak': return `${ELEMENTS[t.element]} cards deal 50% more damage.`;
    case 'remark': return t.cycle.length === 1
      ? `Marks itself with ${ELEMENTS[t.cycle[0]!]} after each turn.${stops}`
      : `Marks itself after each turn, in this order: ${t.cycle.map(e => ELEMENTS[e]).join(', ')}.${stops}`;
    case 'fizzle': return 'A reaction removes its mark, so your next card has nothing to react with.';
    case 'shell': return `Cards that don’t cause a reaction deal at most ${t.cap} damage.`;
    case 'toll': return `Names an element each turn. Each card you play of that element raises its attack by ${t.attack}.`;
    case 'enrage': return `Below half HP, its attacks deal ${t.attack} more.`;
    case 'thorns': return `Each card that hits it deals ${t.damage} damage to you. Block stops this.`;
    case 'veil': return 'Your first card each turn deals no damage. Its mark and Block still work.';
    case 'grudge': return `Each Resonance raises its attack by ${t.attack} for the rest of the fight.`;
    case 'restless': return `Each card you play raises its attack by ${t.attack} this turn.`;
    case 'plate': return `Starts with ${t.armour} armor. Its armor never wears off, but Melt removes it.`;
    case 'leech': return 'Heals for the damage you don’t block.';
    case 'smother': return 'Each reaction works only once per turn.';
    case 'fuse': return `Makes a huge attack every ${t.turns === 3 ? '3rd' : '4th'} turn. The number is how many turns are left.`;
    case 'crack': return `Each reaction makes your later hits this turn deal ${t.damage} more.`;
    case 'shift': return 'Cards of one element deal half damage. The element changes each turn.';
    case 'pierce': return `${t.attack} of its damage ignores Block.`;
    case 'brand': return `Damage you don’t block leaves ${ELEMENTS[t.element]} on you.`;
    case 'second': return t.text;
    case 'guard': return 'While it is alive, the other enemy takes half damage.';
    case 'bond': return 'Marking one enemy marks both.';
    case 'mourn': return `If the other enemy dies first, its attacks deal ${t.attack} more.`;
    case 'mend': return `Heals the other enemy for ${t.heal} each turn. Freeze stops it.`;
    case 'rebirth': return `The first time it dies, it returns with ${Math.round(t.part * 100)}% HP.`;
  }
}
/** A trait in one line, beside its symbol the first time you meet it. The whole of it is one point away. */
export function traitBrief(t: Trait): string {
  switch (t.t) {
    case 'resist': return `${ELEMENTS[t.element]} cards deal half damage`;
    case 'weak': return `${ELEMENTS[t.element]} cards deal 50% more damage`;
    case 'remark': return `Marks itself with ${t.cycle.map(e => ELEMENTS[e]).join(', then ')} after each turn`;
    case 'fizzle': return 'Reactions remove its mark';
    case 'shell': return `Cards that don’t react deal at most ${t.cap} damage`;
    case 'toll': return `Cards of the element it names raise its attack by ${t.attack}`;
    case 'enrage': return `Below half HP, its attacks deal ${t.attack} more`;
    case 'thorns': return `Each card that hits it deals ${t.damage} damage to you`;
    case 'veil': return 'Your first card each turn deals no damage';
    case 'grudge': return `Each Resonance raises its attack by ${t.attack}`;
    case 'restless': return `Each card you play raises its attack by ${t.attack}`;
    case 'plate': return 'Its armor never wears off, but Melt removes it';
    case 'leech': return 'Heals for the damage you don’t block';
    case 'smother': return 'Each reaction works only once per turn';
    case 'fuse': return `Makes a huge attack every ${t.turns === 3 ? '3rd' : '4th'} turn`;
    case 'crack': return `Each reaction adds ${t.damage} damage to later hits this turn`;
    case 'shift': return 'Resists one element. It changes each turn';
    case 'pierce': return `${t.attack} of its damage ignores Block`;
    case 'brand': return `Damage you don’t block leaves ${ELEMENTS[t.element]} on you`;
    case 'second': return 'Changes at half HP';
    case 'guard': return 'While it is alive, the other takes half damage';
    case 'bond': return 'Marking one enemy marks both';
    case 'mourn': return `If the other dies first, its attacks deal ${t.attack} more`;
    case 'mend': return `Heals the other for ${t.heal} each turn`;
    case 'rebirth': return 'Returns once after it dies';
  }
}
/** What it does besides attacking, in full. */
export function specialText(s: Special): string {
  return [
    s.grit ? `Adds ${s.grit} Sea Grit to your discard pile.` : '', s.grow ? `Raises its attack by ${s.grow} for the rest of the fight.` : '',
    s.heal ? `Heals ${s.heal} HP.` : '', s.sap ? `You have ${s.sap} less action next turn.` : '',
    s.mark === undefined ? '' : `Leaves ${ELEMENTS[s.mark]} on you.`,
  ].filter(Boolean).join(' ');
}
