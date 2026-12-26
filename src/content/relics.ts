import type { RelicDef } from '../core/types.ts';

/** Effects are applied in core/combat.ts and core/run.ts, looked up by id. */
export const RELIC_LIST: RelicDef[] = [
  { id: 'tide-pearl', name: 'Tide Pearl', text: 'Start each fight with 8 Block.' },
  { id: 'cracked-bell', name: 'Cracked Bell', text: 'Your first Resonance (same element twice) each turn draws a card.' },
  { id: 'saints-knuckle', name: "Saint's Knuckle", text: 'Resonance (same element twice) adds 5 more damage.' },
  { id: 'storm-glass', name: 'Storm Glass', text: 'Every third mixed reaction in a fight gives an action.' },
  { id: 'drowned-rosary', name: 'Drowned Rosary', text: 'Heal 4 after each fight.' },
  { id: 'salt-ward', name: 'Salt Ward', text: 'Keep up to 10 unused Block between turns.' },
  { id: 'ashen-quill', name: 'Ashen Quill', text: 'Burn deals 4 more damage.' },
  { id: 'fifth-candle', name: 'Fifth Candle', text: 'Gain 1 more action on the first turn of each fight.' },
  { id: 'wax-seal', name: 'Wax Seal', text: 'Each mixed reaction gives 2 Block.' },
  { id: 'broken-oar', name: 'Broken Oar', text: 'The first attack of every enemy deals 7 less.' },
  { id: 'salt-purse', name: 'Salt Purse', text: 'Gain 10 more gold after each fight.' },
  { id: 'old-compass', name: 'Old Compass', text: 'Resting heals 12 more HP.' },
  { id: 'gull-feather', name: 'Gull Feather', text: 'Draw 2 more cards on the first turn of each fight.' },
  { id: 'choir-mask', name: 'Choir Mask', text: 'Resonance (same element twice) gives 4 Block.' },
  { id: 'mirror-shard', name: 'Mirror Shard', text: 'Your first mixed reaction each turn deals 6 more damage.' },
  { id: 'iron-keel', name: 'Iron Keel', text: 'Hits from cards that cost 2 or more deal 7 more damage.' },
  { id: 'cork-charm', name: 'Cork Charm', text: 'Once per run, survive a lethal hit with 30% of your HP.' },
  { id: 'lead-coin', name: 'Lead Coin', text: 'The merchant charges a quarter less.' },

  // Offered after an act boss. Each one changes how the rest of the run plays.
  { id: 'drowned-crown', name: 'Drowned Crown', text: 'Gain 1 more action every turn. Fights no longer give gold.', boss: true },
  { id: 'cursed-lantern', name: 'Cursed Lantern', text: 'Gain 1 more action every turn. Enemies attack for 3 more.', boss: true },
  { id: 'hollow-idol', name: 'Hollow Idol', text: 'Gain 1 more action every turn. You can no longer heal at rest sites.', boss: true },
  { id: 'ninth-bell', name: 'Ninth Bell', text: 'Draw 2 more cards every turn.', boss: true },
  { id: 'saints-hourglass', name: "Saint's Hourglass", text: 'Mixed reactions never weaken, and the first one each turn draws a card.', boss: true },
  { id: 'black-pearl', name: 'Black Pearl', text: 'Gain 25 maximum HP and heal fully.', boss: true },
];
export const RELICS: Record<string, RelicDef> = Object.fromEntries(RELIC_LIST.map(r => [r.id, r]));
