import type { RelicDef } from '../core/types.ts';

/** Effects are applied in core/combat.ts and core/run.ts, looked up by id. */
export const RELIC_LIST: RelicDef[] = [
  { id: 'tide-pearl', name: 'Tide Pearl', text: 'Start each fight with 8 Block.' },
  { id: 'cracked-bell', name: 'Cracked Bell', text: 'Your first Resonance (same element twice) each turn draws 1 card.' },
  { id: 'saints-knuckle', name: 'Saint’s Knuckle', text: 'Resonance (same element twice) deals 5 more damage.' },
  { id: 'storm-glass', name: 'Storm Glass', text: 'Every 3rd reaction in a fight gives 1 action.' },
  { id: 'drowned-rosary', name: 'Drowned Rosary', text: 'Heal 4 HP after each fight.' },
  { id: 'salt-ward', name: 'Salt Ward', text: 'Keep up to 10 Block between turns.' },
  { id: 'ashen-quill', name: 'Ashen Quill', text: 'Burn deals 4 more damage.' },
  { id: 'fifth-candle', name: 'Fifth Candle', text: '+1 action on the first turn of each fight.' },
  { id: 'wax-seal', name: 'Wax Seal', text: 'Each reaction gives 2 Block.' },
  { id: 'broken-oar', name: 'Broken Oar', text: 'Each enemy’s first attack deals 7 less damage.' },
  { id: 'salt-purse', name: 'Salt Purse', text: '+10 gold after each fight.' },
  { id: 'old-compass', name: 'Old Compass', text: 'Resting heals 12 more HP.' },
  { id: 'gull-feather', name: 'Gull Feather', text: 'Draw 2 extra cards on the first turn of each fight.' },
  { id: 'choir-mask', name: 'Choir Mask', text: 'Resonance (same element twice) gives 4 Block.' },
  { id: 'mirror-shard', name: 'Mirror Shard', text: 'Your first reaction each turn deals 6 more damage.' },
  { id: 'iron-keel', name: 'Iron Keel', text: 'Attacks that cost 2 or more deal 7 more damage.' },
  { id: 'cork-charm', name: 'Cork Charm', text: 'Once per run, survive a lethal hit with 30% HP.' },
  // Each of these suits one kind of deck, whoever the hero is.
  { id: 'boiling-censer', name: 'Boiling Censer', text: 'Vaporize triples damage. Draw 1 card less each turn.' },
  { id: 'fog-lantern', name: 'Fog Lantern', text: 'Mist lowers the attack by 3 more.' },
  { id: 'sooty-veil', name: 'Sooty Veil', text: 'Burning enemies’ attacks deal 5 less damage.' },
  { id: 'worn-psalter', name: 'Worn Psalter', text: 'The Resonances (same element twice) in a turn deal +5, +10, +15 damage, and so on.' },
  { id: 'lead-coin', name: 'Lead Coin', text: 'The merchant’s prices are 25% lower.' },

  // Offered after an act boss. Each one changes how the rest of the run plays.
  { id: 'drowned-crown', name: 'Drowned Crown', text: '+1 action each turn. Fights no longer give gold.', boss: true },
  { id: 'cursed-lantern', name: 'Cursed Lantern', text: '+1 action each turn. Enemy attacks deal 3 more damage.', boss: true },
  { id: 'hollow-idol', name: 'Hollow Idol', text: '+1 action each turn. You can’t heal at rest sites.', boss: true },
  { id: 'ninth-bell', name: 'Ninth Bell', text: 'Draw 2 extra cards each turn.', boss: true },
  { id: 'saints-hourglass', name: 'Saint’s Hourglass', text: 'Reactions never weaken. The first one each turn draws 1 card.', boss: true },
  { id: 'black-pearl', name: 'Black Pearl', text: '+25 max HP. Heal to full.', boss: true },
];
export const RELICS: Record<string, RelicDef> = Object.fromEntries(RELIC_LIST.map(r => [r.id, r]));
