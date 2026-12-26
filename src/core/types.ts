/** 0 Water, 1 Fire, 2 Ice, 3 Lightning, 4 Wind, 5 Earth. Kept numeric because reaction keys are sorted pairs. */
export type Element = 0 | 1 | 2 | 3 | 4 | 5;

/** Extra effect that only happens when a condition is met. */
export interface Bonus { damage?: number; block?: number; draw?: number; burn?: number; /** Points on the hero's own meter. */ meter?: number }

/** Lasting effects from cards, active until the fight ends. Texts are in content/cards.ts. */
export type Power = 'current' | 'pyre' | 'rime' | 'storm' | 'breath' | 'bedrock' | 'road' | 'howl' | 'hymn' | 'kata' | 'brittle';

export interface CardStats {
  damage: number;
  block: number;
  draw: number;
  /** Actions needed to play it. */
  cost: number;
  /** Lowers the enemy's attack this turn. */
  weaken: number;
  /** Turns of burn applied. */
  burn: number;
  /** Extra damage per mixed reaction already triggered this turn. */
  perReaction: number;
  /** Extra damage as a fraction of the block you hold. */
  blockDamage: number;
  /** Reacts, but leaves the enemy's old mark in place. */
  linger: boolean;
  /** Leaves the deck until the fight ends. */
  once: boolean;
  /** Actions gained. Only on once-per-fight cards, or decks could loop forever. */
  gain: number;
  heal: number;
  /** When this card causes a mixed reaction. */
  onReact: Bonus;
  /** When this card repeats the enemy's mark. */
  onSame: Bonus;
  /** When this is the first card of the turn. */
  opener: Bonus;
  /** Points added to the hero's own meter: links, for the Exile. */
  meter: number;
  /** Uses up the whole meter, and adds this for each point. */
  spend: Bonus | null;
  power: Power | null;
  /** No element: leaves no mark and never reacts. */
  inert: boolean;
  /** Hits both enemies, and reacts with each one's own mark. */
  sweep: boolean;
  /** Cancels the attack without needing a reaction. */
  freeze: boolean;
  /** Vaporize multiplies this card's damage by this much. */
  vapor: number;
  /** Extra damage for your next Fire card this turn. */
  prime: number;
  /** Lands this many times. Every flat bonus counts for each. */
  hits: number;
  /** Multiplies the turns of Burn on the enemy. */
  fan: number;
  /** Deals all the Burn on the enemy at once, and leaves `ember` turns of it. */
  ignite: boolean; ember: number;
  /** Extra damage for each point taken off the enemy's attack. */
  steal: number;
  /** When the enemy's attack has been lowered. */
  onLow: Bonus;
  /** When the enemy is burning. */
  onBurn: Bonus;
  /** At the start of your next turn. */
  next: { block?: number; draw?: number; actions?: number };
  /** Added to its damage and its Block for every time it was played before in this fight. */
  growDamage: number; growBlock: number;
  /** What an enemy takes when it attacks you this turn. */
  answer: number;
  /** Costs every action you have left, and lands once for each. */
  all: boolean;
  /** Gives as much Block as you already have. */
  double: boolean;
  /** Max HP for a killing blow. */
  feast: number;
  /** Brings every reaction back to full strength. */
  renew: boolean;
  /** Takes off the next attack once more whatever was already taken off it. */
  calm: boolean;
  /** Extra damage per card already played this turn. */
  perCard: number;
  /** Lands once more for each reaction this turn. */
  echo: boolean;
}
export type Rarity = 'starter' | 'common' | 'rare' | 'junk';
export interface CardDef extends Partial<CardStats> {
  id: string;
  name: string;
  element: Element;
  rarity: Rarity;
  /** Only this hero can find it. Cards without one are for everybody. */
  hero?: string;
  upgrade: Partial<CardStats>;
}

/** What makes a hero play differently. Each kind is handled in core/combat.ts. */
export type HeroRule = { name: string; text: string; /** How cards say it: they 'Break' a 'link'. */ gain: string; unit: string; /** What one of them does, for the box beside a card. */ term: string } & (
  /** Mixed reactions at full strength fill the meter, up to what the finisher needs, and every hit adds `damage` per point. It lasts all fight. */
  | { t: 'chain'; damage: number }
);
/** A blow that costs nothing, and uses up the hero's whole meter. */
export interface Finisher {
  name: string;
  /** How far the meter goes. The blow needs all of it. */
  links: number;
  /** To every enemy, whatever its rules. */
  damage: number;
  text: string;
  /** The card whose effect it borrows on screen. */
  look: string;
}
/** One step of how a hero works, for the screen where you choose one: a small picture and a sentence. */
export interface Lesson { show: 'react' | 'meter' | 'spend' | 'finisher'; text: string }
export interface HeroDef {
  /** Also the folder under public/art/fighters. */
  id: string;
  name: string;
  hp: number;
  /** The elements every run starts with. */
  elements: Element[];
  deck: string[];
  rule: HeroRule;
  /** Who they are, where you choose them. */
  story: string;
  /** How their rule works, one short line per step. */
  how: Lesson[];
  /** What comes back to them, one at every rest stop, in this order. */
  memories: string[];
  finisher: Finisher;
  /** The color of the border on their own cards: a `rim-` class in src/ui/styles/cards.css. */
  border: string;
  /** Their own cards that wait on their own bar, one set per level: see OWN in unlocks.ts. The first set needs a card in a starting element, so that the next run can already hold it. */
  unlocks: string[][];
}
export interface CardInst { uid: number; id: string; up: boolean }

export type Trait =
  | { t: 'resist'; name: string; element: Element }
  | { t: 'remark'; name: string; cycle: Element[]; opens?: Element }
  | { t: 'fizzle'; name: string }
  | { t: 'shell'; name: string; cap: number }
  | { t: 'toll'; name: string; attack: number }
  | { t: 'enrage'; name: string; attack: number }
  | { t: 'weak'; name: string; element: Element }
  | { t: 'thorns'; name: string; damage: number }
  | { t: 'veil'; name: string }
  | { t: 'grudge'; name: string; attack: number }
  | { t: 'restless'; name: string; attack: number }
  | { t: 'plate'; name: string; armour: number }
  | { t: 'leech'; name: string }
  | { t: 'smother'; name: string }
  | { t: 'rebirth'; name: string; part: number }
  | { t: 'fuse'; name: string; turns: number }
  | { t: 'crack'; name: string; damage: number }
  | { t: 'shift'; name: string; cycle: Element[] }
  | { t: 'pierce'; name: string; attack: number }
  /** Its attacks leave an element on you when they get through your Block. */
  | { t: 'brand'; name: string; element: Element }
  /** At half health it takes another shape: a row in FORMS. */
  | { t: 'second'; name: string; becomes: string; text: string }
  // Only make sense in pairs.
  | { t: 'guard'; name: string }
  | { t: 'bond'; name: string }
  | { t: 'mourn'; name: string; attack: number }
  | { t: 'mend'; name: string; heal: number };

/** What else an enemy does on its turn. `mark` leaves an element on you. */
export interface Special { grit?: number; grow?: number; heal?: number; sap?: number; mark?: Element }
/** What an enemy does with a turn. An attack of 0 makes it a quiet turn: it does the rest and leaves you alone. One that does nothing at all is winding up for the next. */
export type Intent = [attack: number, armour: number, special?: Special];

export interface EnemyDef {
  id: string;
  name: string;
  /** 'minor' enemies only appear in pairs. */
  kind: 'normal' | 'elite' | 'boss' | 'duel' | 'minor';
  hp: number;
  /** Repeated in order. A boss starts its second shape's list from the top, but skips a quiet start right after a quiet turn. */
  intents: Intent[];
  /** Which act it appears in, 0 to 2. */
  act?: number;
  /** Attack added every turn. In act 1 this is 0: attacks there only grow when the enemy shows it. The practice duel instead adds `ramp` each time its intents repeat, as in the prototype. */
  rise: number; ramp?: number;
  traits: Trait[];
  /** Folder under public/art/fighters. */
  art: string;
  /** A later shape of another enemy, with the same name and pictures. Never met on its own. */
  form?: boolean;
  /** The element that colors the scene for the rest of the fight once a boss has taken this shape. */
  tint?: Element;
  /** Spoken as the fight begins, and as it ends. */
  lines?: { open: string; fall?: string };
  /** Who it was before the sea, for the Collection. */
  was?: string;
}
export interface TideDef {
  name: string;
  /** Its picture, under public/art/fx. */
  art: string;
  /** The element it leaves on everyone, after every `every` turns. */
  mark: Element; every: number;
  /** Extra gold for winning. */
  gold: number;
  text: string;
  /** The same in a few words, for the map's legend. */
  short: string;
}

/** One stop's opponents: one enemy, or two. */
export interface FightDef { id: string; name: string; act: number; kind: 'normal' | 'elite' | 'boss' | 'duel'; enemies: string[] }

export interface RelicDef { id: string; name: string; text: string; boss?: boolean }

export type PickMode = 'upgrade' | 'remove' | 'transform' | 'copy';
export interface EventChoice {
  label: string;
  detail: string;
  result: string;
  hp?: number;
  maxHp?: number;
  gold?: number;
  relic?: boolean;
  /** Gain a random rare card. */
  rare?: boolean;
  pick?: PickMode;
  /** How many cards to pick, one after another. One if left out. */
  times?: number;
  /** Sea Grit that joins the deck for good, until something removes it. */
  grit?: number;
  /** Leads to a fight that guards a relic: a tougher normal one, or an elite. */
  fight?: 'normal' | 'elite';
  /** Leads to a card choice. */
  cards?: 'common' | 'rare';
}
/** `act` ties an event to one act; the others can turn up anywhere. `hero` keeps it for the one whose past it is. */
export interface EventDef { id: string; name: string; act?: number; hero?: string; text: string; choices: EventChoice[] }

export interface Rng { s: number }
