import type { Element, EnemyDef, FightDef, Intent, Special, Trait } from '../core/types.ts';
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
    ['drowned-bishop', 'Drowned Bishop', 'boss', 495, 0, [[0, 0, { grit: 2 }], [47, 0], [42, 0, { grow: 10 }]], [{ t: 'remark', name: 'Blessing', cycle: [0, 2] }, { t: 'second', name: 'Last Rites', becomes: 'drowned-bishop-2', text: 'At half health it changes, at the end of its turn. It marks itself only with Ice, and its attacks leave Water on you.' }]],
    ['lamprey-queen', 'Lamprey Queen', 'boss', 415, 0, [[26, 0], [0, 0, { grow: 12 }], [38, 0]], [{ t: 'leech', name: 'Blood-drinker' }, { t: 'pierce', name: 'Needle Teeth', attack: 5 }, { t: 'second', name: 'Torn Crown', becomes: 'lamprey-queen-2', text: 'At half health it changes, at the end of its turn. It stops healing and hits harder, but each mixed reaction makes your later hits this turn deal 4 more.' }]],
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
    ['faceless-saint', 'Faceless Saint', 'normal', 366, 17, [[25, 0], [22, 14], [31, 0]], [{ t: 'toll', name: 'Judgement', attack: 5 }]],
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
  'drowned-bishop': { open: 'Kneel, and I will wash the salt from your name.', fall: 'Then who will bless the tide?' },
  'drowned-bishop-2': { open: 'You will be clean. You will be cold.' },
  'lamprey-queen': { open: 'Another one the sea did not want. I am less particular.', fall: 'The crown sinks first.' },
  'lamprey-queen-2': { open: 'You dare open what I had closed?' },
  'drowned-duelist': { open: 'On your guard. I have been waiting for low water.' },
  'bell-warden': { open: 'The bell counts the living. It is one too many.' },
  'tithe-collector': { open: 'You left the sea without paying.' },
};
for (const e of list) if (LINES[e.id]) e.lines = LINES[e.id];
/** The colour the scene takes on when a boss changes: ice for the Bishop, blood for the Queen. */
const TINTS: Record<string, EnemyDef['tint']> = { 'drowned-bishop-2': 2, 'lamprey-queen-2': 1 };
for (const e of list) if (TINTS[e.id] !== undefined) e.tint = TINTS[e.id];
/** Who they were before the sea came. */
const WAS: Record<string, string> = {
  'tide-acolyte': 'Carried water up to the font for thirty years. Lately the water has been doing the carrying.',
  'candle-wretch': 'The chapel kept one candle for every drowned sailor. One night they all lit at once.',
  'barnacle-knight': 'Swore to guard the shore until he was relieved. Nobody remembered to relieve him.',
  'gull-swarm': 'They followed the fishing boats. There are no boats now, and they are still following.',
  'powder-penitent': 'Blew a hole in the sea wall, for reasons that seemed good. Still trying to put it right with the same powder.',
  'glass-saint': 'A window, once. The saint in it was glad to get out, until the first step.',
  'drowned-page': 'Learned bandaging from a book. The book was about ships.',
  'harpooner': 'Never missed. That was the trouble.',
  'shield-squire': 'Was told to hold the shield and wait. Is very good at both.',
  'lamplighter': 'Still lights the lamps, on streets that lie ten fathoms down.',
  'sister-brine': 'She wept at the funeral, and did not stop.',
  'sister-cinder': 'She did not weep at the funeral. People remarked on it.',
  'drowned-duelist': 'Eleven duels, eleven wins, and a twelfth appointment with the tide.',
  'bell-warden': 'Rang the flood bell all night. Most of the town took it for a wedding.',
  'tithe-collector': 'Took one part in ten. The sea liked the arrangement, and raised the rate.',
  'drowned-bishop': 'He promised that the sea would part for the faithful. It did, briefly.',
  'lamprey-queen': 'They crowned her to keep the sea quiet. Nobody told the lampreys it was only for show.',
  // The Sunken Cloister. They knew. docs/LORE.md says what.
  'wax-choir': 'The novices had lovely voices, and no idea when to stop.',
  'rust-templar': 'Closed every rivet himself, from the inside.',
  'salt-widow': 'She has been told that time heals. She has been told it often.',
  'ember-monk': 'Was asked to keep the fire going. Nobody said where.',
  'tide-oracle': 'Has never been wrong. Has been asked to be.',
  'hollow-drummer': 'Kept time for processions, weddings and one drowning.',
  'choir-alto': 'Asked to be buried, and was. It has not affected her voice.',
  'choir-tenor': 'Asked to be burned, and was. The alto wanted a grave for two, and still brings it up.',
  'gravedigger': 'He digs. He has not asked why the graves are empty.',
  'grave-hound': 'Guards one grave in particular. It is the Gravedigger’s, and nobody has told him.',
  'living-reliquary': 'Was made to guard a saint. It is empty now, and still very careful.',
  'sexton': 'Every relic he sold was genuine. All nineteen fingers.',
  'abbess': 'Forgives him at once, every time. It saves asking.',
  'thurifer': 'Burned incense in the crypt for a week, and would rather not say why.',
  'hollow-abbot': 'Asked for silence, and got it.',
  'reef-colossus': 'Nobody in the abbey built this. The sea did, and has not explained it.',
  'choir-of-nine': 'They are nearly at the end of the psalm. They have been nearly at the end all evening.',
  'candle-king': 'Paid for every candle in the chapel, and was promised he would never sit in the dark.',
  // The Ashen Belfry.
  'storm-gargoyle': 'Carved to keep the rain off the bell. There is no bell.',
  'ashen-heronling': 'It should have been tomorrow.',
  'faceless-saint': 'They left the face for later.',
  'abyssal-leech': 'Followed the warmth up from the bottom of the sea.',
  'cinder-reliquary': 'To be emptied every fourth hour. The monk who emptied it has gone.',
  'weeping-colossus': 'The town paid it to do the mourning.',
  'herald-rain': 'Came to announce a storm. It was already here.',
  'herald-thunder': 'Always arrives a moment after the light, and is used to apologising.',
  'ashwing-mother': 'Found the warmest place on the coast to raise her young.',
  'ashwing-chick': 'Hatched this evening. It hatches every evening.',
  'chained-penitent': 'Has confessed to everything, including this.',
  'inquisitor': 'Ran out of charges some time ago. The court is still sitting.',
  'sun-idol': 'Noon, as far as anyone can remember it.',
  'moon-idol': 'Carved by people who had not seen midnight for a while.',
  'stained-seraph': 'It was the west window. The sun has been going down in it ever since.',
  'the-undertaker': 'Has the measurements. Is in no hurry.',
  'ash-heron': 'It came here every evening to burn out. This is the first time it has had to stay.',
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
export const brandText = (e: Element) => `${ELEMENTS[e]} is on you: attacks deal ${BRANDED} more. A card that gives Block washes it off. If the card is of another element, that also counts as a mixed reaction.`;
/** `kind` matters for bosses, which Freeze never stops. */
export function traitText(t: Trait, kind?: EnemyDef['kind']): string {
  const stops = kind === 'boss' ? '' : ' Freeze stops it.';
  switch (t.t) {
    case 'resist': return `${ELEMENTS[t.element]} cards deal half damage.`;
    case 'weak': return `${ELEMENTS[t.element]} cards deal half as much again.`;
    case 'remark': return t.cycle.length === 1
      ? `Marks itself with ${ELEMENTS[t.cycle[0]!]} after each of its turns.${stops}`
      : `Marks itself after each of its turns: ${t.cycle.map(e => ELEMENTS[e]).join(', ')}, repeating.${stops}`;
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
    case 'smother': return 'Each mixed reaction works only once a turn, with no half strength.';
    case 'fuse': return `Every ${t.turns === 3 ? 'third' : 'fourth'} turn it lets go of everything at once. Watch the countdown.`;
    case 'crack': return `Each mixed reaction you trigger makes every later hit this turn deal ${t.damage} more.`;
    case 'shift': return 'Cards of one element deal half damage. The element changes every turn.';
    case 'pierce': return `${t.attack} of its attack goes straight through Block.`;
    case 'brand': return `An attack that gets through your Block leaves ${ELEMENTS[t.element]} on you.`;
    case 'second': return t.text;
    case 'guard': return 'While it stands, the other enemy takes half damage.';
    case 'bond': return 'A mark left on either enemy lands on both.';
    case 'mourn': return `If the other enemy dies first, attacks for ${t.attack} more.`;
    case 'mend': return `Heals the other enemy for ${t.heal} at the end of each turn. Freeze stops it.`;
    case 'rebirth': return `The first time it falls, it returns with ${Math.round(t.part * 100)}% health.`;
  }
}
/** A trait in one line, beside its symbol the first time you meet it. The whole of it is one point away. */
export function traitBrief(t: Trait): string {
  switch (t.t) {
    case 'resist': return `${ELEMENTS[t.element]} cards deal half damage`;
    case 'weak': return `${ELEMENTS[t.element]} cards deal half as much again`;
    case 'remark': return `Marks itself with ${t.cycle.map(e => ELEMENTS[e]).join(', then ')} after each turn`;
    case 'fizzle': return 'Mixed reactions burn its mark away';
    case 'shell': return `Only mixed reactions deal more than ${t.cap}`;
    case 'toll': return `Names an element each turn: its cards add ${t.attack} attack`;
    case 'enrage': return `Attacks for ${t.attack} more below half health`;
    case 'thorns': return `Each card that hits it costs you ${t.damage} health`;
    case 'veil': return 'The first card each turn deals no damage';
    case 'grudge': return `Each Resonance raises its attack by ${t.attack}`;
    case 'restless': return `Every card you play adds ${t.attack} to its attack`;
    case 'plate': return 'Its armour never wears off, but Melt removes it';
    case 'leech': return 'Heals for the damage you fail to block';
    case 'smother': return 'Each mixed reaction works only once a turn';
    case 'fuse': return `A huge attack every ${t.turns === 3 ? 'third' : 'fourth'} turn`;
    case 'crack': return `Each mixed reaction adds ${t.damage} to later hits this turn`;
    case 'shift': return 'Resists one element, and another every turn';
    case 'pierce': return `${t.attack} of its attack goes through Block`;
    case 'brand': return `Unblocked attacks leave ${ELEMENTS[t.element]} on you`;
    case 'second': return 'Changes once it is down to half health';
    case 'guard': return 'While it stands, the other takes half damage';
    case 'bond': return 'A mark on either enemy lands on both';
    case 'mourn': return `Attacks for ${t.attack} more if the other dies first`;
    case 'mend': return `Heals the other for ${t.heal} each turn`;
    case 'rebirth': return 'Returns once after it falls';
  }
}
/** What it does besides attacking, in full. */
export function specialText(s: Special): string {
  return [
    s.grit ? `Adds ${s.grit} Sea Grit to your discard pile.` : '', s.grow ? `Gains ${s.grow} attack for the fight.` : '',
    s.heal ? `Heals ${s.heal}.` : '', s.sap ? `Takes ${s.sap} action from your next turn.` : '',
    s.mark === undefined ? '' : `Leaves ${ELEMENTS[s.mark]} on you.`,
  ].filter(Boolean).join(' ');
}
