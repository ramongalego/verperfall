// The shape of every file in src/art/settings/. Those JSON files hold all art tuning; the playground can edit and save them.

export const POSES = ['idle', 'attack', 'hit', 'defence', 'death'] as const;
export type Pose = (typeof POSES)[number];
/** A pose, or one of the pictures only heroes can have: MOVES in settings.ts. */
export type Stance = Pose | 'windup' | `attack-${string}`;
export const FACES = ['right', 'left'] as const;

/** A grid of equal frames in one image, read left to right, then top to bottom. */
export interface Sheet { cols: number; rows: number; frames: number; fps: number; loop?: boolean }

/** Measured from the soles of the feet. 1 = the height of the standing image. `x` counts toward the opponent. */
export interface Point { x: number; y: number }
export const POINTS = ['chest', 'head', 'weapon', 'feet'] as const;
export type PointName = (typeof POINTS)[number];

/** A separate image, the same size as the pose it belongs to, that swings on its own: hair, a cloak, a bell. */
export interface Layer {
  /** Drawn behind the body instead of in front. */
  behind?: boolean;
  /** Where it is attached, as a fraction of the image from the top left. */
  pivot: { x: number; y: number };
  /** Degrees to each side. */
  swing: number;
  /** Seconds for one swing there and back. */
  seconds: number;
  /** Starts the swing later, 0 to 1 of a cycle, so layers do not move in step. */
  offset?: number;
}

export interface FighterLook {
  /** Which way the artwork looks. The game mirrors it if that is the wrong way for the battlefield. */
  faces: (typeof FACES)[number];
  scale: number;
  /** Moves the figure from its usual spot, in % of the battlefield. `x` is to the right, `y` is up. */
  x: number; y: number;
  /** The point in the image that stands on the ground, as a fraction from the top left. */
  anchor: { x: number; y: number };
  /** Width of the shadow. 0 hides it. */
  shadow: number;
  points: Record<PointName, Point>;
  /** Movement for a still idle image: breathing and leaning in %, and seconds per breath. */
  idle: { breathe: number; sway: number; seconds: number };
  /** Makes one pose larger or smaller, for a picture whose body was drawn at another size than the standing one. */
  poses?: Partial<Record<Stance, number>>;
  /** Poses that are animated sprite sheets rather than one still image. */
  sheets: Partial<Record<Stance, Sheet>>;
  layers: Record<string, Layer>;
  /** The enemy whose shape it borrows, as a dark shade, until there is a picture of its own. That picture then needs its own anchor and points. */
  shade?: string;
}
/** `default` applies to everyone; each fighter lists only what differs. */
export type FighterSettings = { default: FighterLook } & Record<string, Partial<FighterLook>>;

export const SCENE_LAYERS = ['background', 'midground', 'atmosphere', 'foreground'] as const;
export type SceneLayer = (typeof SCENE_LAYERS)[number];
export interface LayerLook {
  /** How far it moves against the pointer, in % of the screen. 0 stays still. */
  depth: number;
  opacity?: number;
  /** A CSS blend mode, such as "screen" for mist. */
  blend?: string;
  /** Slow movement, in % of the screen. `tile` scrolls forever; otherwise it goes there and back. */
  drift?: { x: number; y: number; seconds: number; tile?: boolean };
  /** Fades between `opacity` and this value. */
  pulse?: { to: number; seconds: number };
  /** Stretch to the screen instead of filling it by cropping. */
  stretch?: boolean;
}
export interface SceneLook {
  name: string;
  /** Scene to borrow while this one has no background. */
  fallback?: string;
  layers: Partial<Record<SceneLayer, LayerLook>>;
  /** Floating particles: a name from effects.json and how many appear each second. */
  particles?: { emitter: string; rate: number };
}
export interface SceneSettings {
  /** Usual settings for each layer. A scene lists only what differs. */
  default: Record<SceneLayer, LayerLook>;
  /** Color wash per act, used only while a scene is borrowing another one's background. */
  tints: ([string, string] | null)[];
  /** The battle scene of each act. */
  battles: string[];
  scenes: Record<string, SceneLook>;
}

export interface Emitter {
  count: number;
  /** Seconds each particle lives: shortest and longest. */
  life: [number, number];
  /** Speed in % of the screen per second. */
  speed: [number, number];
  /** Direction in degrees: 0 is right, 90 is up. `spread` widens it. */
  angle: number; spread: number;
  /** Pulls down (or up, if negative), in % of the screen per second squared. */
  gravity: number;
  /** Size in % of the screen width. */
  size: [number, number];
  /** Colors, or "ink" for the colors of the element that caused it. */
  colours: string[] | 'ink';
  /** Optional image from fx/ to use instead of a dot. */
  image?: string;
}
/** Two numbers: for the weakest and the strongest hit. */
export type Range = [number, number];
/** What happens on screen for one battle cue. Everything is optional. */
export interface CueLook {
  /** Sheet to play. "{element}" becomes water, fire and so on. */
  sheet?: string;
  particles?: string;
  overlay?: string;
  /** Where on the fighter it happens. */
  at?: PointName;
  /** Milliseconds to wait. */
  delay?: number;
  /** Only for hits of at least `from` damage. Size in % of the screen. */
  shake?: { from: number; size: Range; ms: Range };
  stop?: { from: number; ms: Range };
  /** Brightens the fighter and knocks it back, in % of its width. */
  flash?: { brightness: number; knock: Range; ms: Range };
  /** The view closes in on the fighter for a moment. */
  punch?: { from: number; scale: Range; ms: Range };
  /** Light around the point where it happens. Size in % of the screen; the element's color unless one is given. */
  flare?: { from?: number; colour?: string; opacity: number; size: number; ms: number };
}
export const CUES = ['cast', 'impact', 'kill', 'spent', 'finisher', 'wound', 'blocked', 'gainBlock', 'empower', 'burn', 'reaction', 'freeze', 'heal', 'fall', 'felled', 'rebirth', 'enrage', 'saved', 'stagger', 'change'] as const;
export type CueName = (typeof CUES)[number];
export interface EffectSettings {
  /** Damage that counts as the strongest hit. */
  strongest: number;
  /** With two enemies side by side no sheet gets wider than this, in % of the screen. */
  pairSize: number;
  /** What makes blows feel heavy. */
  feel: {
    /** From this damage a deep drum lies under the hit. */
    heavy: number;
    /** Semitones each further card of a turn hits higher. */
    climb: number;
    /** Semitones above the first for each link of the chain. */
    scale: number[];
    /** How much paler than its picture a falling enemy's ash is, from 0 to 1. */
    ash: number;
  };
  /** Dark, middle, light and highlight color of each element, in element order. */
  inks: [string, string, string, string][];
  sheets: Record<string, Sheet & { /** Width in % of the screen. */ size: number }>;
  overlays: Record<string, { ms: number; opacity: number; blend?: string }>;
  emitters: Record<string, Emitter>;
  /** Keys are a cue, "cue.element" or "cue.card-id". The most specific one adds to the general one. */
  cues: Record<string, CueLook>;
  /** Which of the prototype's twelve drawn effects each card uses. Cards not listed use their element's. */
  vectors: Record<string, number>;
}

/** All in milliseconds. They only pace the animation: results are decided and saved before anything moves. */
export interface Timing {
  /** From playing a card to the hit, and how long the prototype's drawn effects last. */
  hit: number; effect: number;
  /** The hero's movement, and when the pose changes. */
  cast: number; castPose: number;
  /** A card played while the last one still resolved takes this share of the time to its hit. */
  hurry: number;
  /** After the hit, how long the poses hold: normal and heavy hits. The next card never waits for it. */
  settle: number; settleHeavy: number;
  /** An enemy's lunge, when it lands, and the pause after. */
  lunge: number; lungeHit: number; lungeRest: number;
  burn: number; frozen: number; remark: number; enrage: number; notice: number;
  /** An enemy's turn without an attack. */
  quiet: number;
  /** After the last blow: how long the fall is always shown, and when the screen moves on by itself. */
  fall: number; end: number;
  fade: number; number: number; reaction: number; message: number;
  /** A broken link's spark on its way from the enemy to the chain, the gap before a second one, and an enemy thrown off balance by a full block. */
  spark: number; sparkNext: number; stagger: number;
  /** The gap between the blows of a card that lands more than once. They run on top: the next card never waits for them. */
  again: number;
  /** The hero's finisher: from the click to the blow, the gap between two links giving way, and the links' flight to the enemy. */
  finale: number; finaleSnap: number; whip: number;
  /** Links a card spends: the gap between two of them, and how long the pieces fly after the blow. */
  linkGap: number; scatter: number;
  /** After a run: a pearl's way into the bar, the gap to the next, and a new card turning over. */
  pearl: number; pearlGap: number; reveal: number;
  /** How long a met goal stays in the corner. */
  cheer: number;
  /** New gold being counted in. */
  count: number;
  cardPlayed: number; cardDrawn: number; cardGap: number; cardSlide: number;
  screen: number; speech: number; lastWords: number; wave: number;
  /** Block closing around the hero, or being hit. */
  shell: number;
  /** A boss taking its second shape; and one falling: how long it stands there first, and how long it takes to come apart. */
  change: number; bossHold: number; bossFade: number;
}
export interface Battlefield {
  /** Height of the ground above the bottom of the battlefield, in %. */
  ground: number;
  /** Where feet stand (% across) and the usual width of the drawing area (% of the battlefield). */
  hero: { x: number; width: number };
  /** How the hero's body moves with the cards of each element, on top of the drawn pose: `x` forward and `y` down in % of its size, `turn` in degrees, `at` from 0 to 1. Harder hits move further. */
  moves: Record<string, { x: number; y: number; turn: number; at: number }[]>;
  /** How the shade of a borrowed picture looks: its color, how much of the picture stays visible (0 to 1), and its pale edge, `blur` in % of the height. */
  shade: { fill: string; keep: number; glow: string; blur: number };
  /** How far before the hero's chest the shell of Block is hit, in % of the screen. */
  shell: number;
  alone: { x: number[]; width: number };
  pair: { x: number[]; width: number };
}
export interface Interface {
  /** A layout from src/ui/cardLayouts.ts. */
  cardLayout: string;
  /** Where the face is in every hero's portrait, as a fraction from the top left, and how tall the whole picture is in the small arch, in % of it. */
  face: Point & { tall: number };
}
