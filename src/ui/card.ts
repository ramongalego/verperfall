import { cardName, POWER_LINE, POWERS, stats } from '../content/cards.ts';
import { ELEMENT_KEYS, INTERFACE } from '../art/settings.ts';
import { ELEMENTS } from '../content/elements.ts';
import { HEROES } from '../content/heroes.ts';
import { burnDamage } from '../core/combat.ts';
import type { Bonus, CardInst, CardStats, Element } from '../core/types.ts';
import { artUrl } from './assets.ts';
import { LAYOUTS } from './cardLayouts.ts';
import { h } from './dom.ts';

type Face = Pick<CardInst, 'id' | 'up'>;
export const actions = (n: number) => `${n} action${n === 1 ? '' : 's'}`;

/** What the card's hero calls the points on their meter, and how a card says it gives some. */
const unit = (hero?: string) => (hero ? HEROES[hero]!.rule.unit : '');
const gains = (n: number, hero?: string) => (hero ? `${HEROES[hero]!.rule.gain} ${n} ${unit(hero)}${n === 1 ? '' : 's'}` : '');
const bonus = (b: Bonus, hero?: string) => [b.damage ? `+${b.damage} damage` : '', b.block ? `${b.damage ? '' : '+'}${b.block} Block` : '', b.draw ? `Draw ${b.draw}` : '', b.burn ? `Burn ${b.burn}` : '', b.meter ? gains(b.meter, hero) : ''].filter(Boolean).join(', ');
const when = (name: string, b: Bonus, hero?: string) => (Object.keys(b).length ? `${name}: ${bonus(b, hero)}` : '');

/** What a card leaves for the start of your next turn, as the card says it. */
const later = (n: CardStats['next']) => [n.block ? `+${n.block} Block` : '', n.draw ? `Draw ${n.draw}` : '', n.actions ? `+${actions(n.actions)}` : ''].filter(Boolean).join(', ');
/** The same in words, to follow "you". */
export function waits(n: CardStats['next']): string {
  const s = (k: number) => (k === 1 ? '' : 's'), list = [n.block ? `get ${n.block} Block` : '', n.draw ? `draw ${n.draw} extra card${s(n.draw)}` : '', n.actions ? `have ${n.actions} more action${s(n.actions)}` : ''].filter(Boolean);
  return [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(' and ');
}
/** What a card costs. Some take every action you have left. */
export const costText = (card: Face) => (stats(card).all ? 'All your actions' : actions(stats(card).cost));

const times = (n: number) => (n === 2 ? 'twice' : `${n} times`), FAN: Record<number, string> = { 2: 'Doubles', 3: 'Triples' };

/** The two or three short lines printed on the card. */
function lines(card: Face): string[] {
  const s = stats(card);
  if (s.inert) return ['No effect', 'Play to remove'];
  return [
    s.power ? 'Power' : '', s.power ? POWER_LINE[s.power] : '',
    s.damage ? `${s.damage} damage` : s.blockDamage ? 'Damage = Block' : '',
    s.freeze ? 'Freeze all' : '',
    s.hits > 1 ? `Hits ${times(s.hits)}` : '', s.all ? 'Uses all actions' : '', s.echo ? '+1 hit per reaction' : '',
    s.perCard ? `+${s.perCard} per card played` : '', s.growDamage ? `Grows: +${s.growDamage} damage` : '',
    s.sweep && s.damage ? 'Hits all' : '',
    s.block ? `+${s.block} Block` : '', s.double ? 'Doubles your Block' : '', s.growBlock ? `Grows: +${s.growBlock} Block` : '',
    s.answer ? `Hits back: ${s.answer}` : '', later(s.next) ? `Next turn: ${later(s.next)}` : '', s.renew ? 'Renews reactions' : '',
    s.draw ? `Draw ${s.draw}` : '',
    s.gain ? `+${actions(s.gain)}` : '',
    s.heal ? `Heal ${s.heal}` : '',
    s.meter ? gains(s.meter, s.hero) : '',
    s.vapor > 2 ? `Vaporize: ×${s.vapor}` : '',
    s.prime ? `Next Fire: +${s.prime}` : '',
    s.fan > 1 ? `${FAN[s.fan]} Burn` : '',
    s.ignite ? 'Sets off all Burn' : '', s.ember ? `Leaves ${s.ember} turns` : '',
    s.steal ? `+${s.steal} per Weaken` : '',
    when('Weakened', s.onLow, s.hero), when('Burning', s.onBurn, s.hero),
    when('React', s.onReact, s.hero), when('Repeat', s.onSame, s.hero), when('First', s.opener, s.hero),
    // The full card text says what is added; here the main number above it already does.
    s.spend ? `+${Object.values(s.spend)[0]} per ${unit(s.hero)} spent` : '',
    s.burn ? `Burn ${s.burn}` : '',
    s.perReaction ? `+${s.perReaction} per reaction` : '',
    s.blockDamage && s.damage ? '+half Block' : '',
    s.weaken ? `Weaken ${s.weaken}` : '', s.calm ? 'Doubles Weaken' : '',
    s.feast ? `Kill: +${s.feast} max HP` : '',
    s.linger ? 'Keeps the mark' : '',
    s.once ? 'Once per fight' : '',
  ].filter(Boolean);
}

/** One thing a card does. `name` is how the card itself says it: picking the card up opens a box with that name. Without one, the card already says it all. */
interface Rule { name?: string; /** A full sentence, for places with room. */ text: string; /** What the box says, where that is not the sentence. */ box?: string }

function rules(card: Face, burn: number): Rule[] {
  const s = stats(card), el = ELEMENTS[s.element], any = (b: Bonus) => Object.keys(b).length > 0, list: (Rule | false | null)[] = s.inert
    ? [{ name: 'No effect', text: 'A useless card. Play it to remove it for this fight. It leaves no mark, so it won’t break up your reactions.' }]
    : [
      s.sweep && { text: `${s.damage ? 'Hits' : 'Affects'} every enemy and reacts with each one’s mark.` },
      s.freeze && { name: 'Freeze all', text: 'Enemies skip their turn. Bosses and enemies frozen before have their attack halved instead.' },
      s.power && { name: POWER_LINE[s.power], text: POWERS[s.power] },
      s.power && { name: 'Power', text: 'Lasts all fight.' },
      s.hits > 1 && { name: `Hits ${times(s.hits)}`, text: `Hits ${times(s.hits)}. Everything that adds damage to your hits counts each time.`, box: 'Everything that adds damage counts for each hit.' },
      s.all && { name: 'Uses all actions', text: 'Uses every action you have left, and hits once for each.' },
      s.echo && { name: '+1 hit per reaction', text: 'Hits once more for each reaction so far this turn.' },
      s.perCard > 0 && { name: `+${s.perCard} per card played`, text: `+${s.perCard} damage for each card you played before it this turn.` },
      s.growDamage + s.growBlock > 0 && { name: 'Grows', text: `Gains ${s.growDamage ? `${s.growDamage} damage` : `${s.growBlock} Block`} each time you play it, until the fight ends.` },
      s.double && { name: 'Doubles your Block', text: 'Doubles the Block you had before you played it.' },
      s.answer > 0 && { name: 'Hits back', text: `Each enemy that attacks you this turn loses ${s.answer} HP.` },
      !!later(s.next) && { name: 'Next turn', text: `Next turn, you ${waits(s.next)}.` },
      s.renew && { name: 'Renews reactions', text: 'Reactions you already used this turn work at full strength again.' },
      s.vapor > 2 && { name: `Vaporize: ×${s.vapor}`, text: `Vaporize multiplies its damage by ${s.vapor} instead of 2.` },
      s.prime > 0 && { name: `Next Fire: +${s.prime}`, text: `Your next Fire card this turn deals ${s.prime} more damage.` },
      s.steal > 0 && { name: `+${s.steal} per Weaken`, text: `+${s.steal} damage for each point the enemy’s attack was lowered by.` },
      any(s.onLow) && { name: 'Weakened', text: `If the enemy’s attack was lowered or it’s frozen: ${bonus(s.onLow, s.hero)}.`, box: 'If the enemy’s attack was lowered or it’s frozen.' },
      s.fan > 1 && { name: `${FAN[s.fan]} Burn`, text: `${FAN[s.fan]} the turns of Burn on the enemy.` },
      s.ignite && { name: 'Sets off all Burn', text: `Deals all the Burn on the enemy at once.${s.ember ? ` Then leaves ${s.ember} turns of Burn.` : ''}` },
      any(s.onBurn) && { name: 'Burning', text: `If the enemy is burning: ${bonus(s.onBurn, s.hero)}.`, box: 'If the enemy has Burn.' },
      any(s.onReact) && { name: 'React', text: `If it causes a reaction: ${bonus(s.onReact, s.hero)}.`, box: 'When this card meets a different element on the enemy.' },
      any(s.onSame) && { name: 'Repeat', text: `If the enemy is already marked with ${el}: ${bonus(s.onSame)}.`, box: 'When the enemy already has this card’s element.' },
      any(s.opener) && { name: 'First', text: `If it’s your first card this turn: ${bonus(s.opener, s.hero)}.`, box: 'If this is your first card this turn.' },
      s.spend && { name: `+${Object.values(s.spend)[0]} per ${unit(s.hero)} spent`, text: `Spends all broken ${unit(s.hero)}s: ${bonus(s.spend)} for each.` },
      // Cards that touch the hero's meter also say what it is for.
      !!s.hero && !!(s.meter || s.spend || s.opener.meter || s.onReact.meter) && { name: unit(s.hero).replace(/^./, c => c.toUpperCase()), text: s.meter ? `${gains(s.meter, s.hero)}.` : '', box: HEROES[s.hero]!.rule.term },
      s.perReaction > 0 && { name: `+${s.perReaction} per reaction`, text: `+${s.perReaction} damage for each reaction so far this turn.` },
      s.blockDamage > 0 && (s.blockDamage === 1 ? { name: 'Damage = Block', text: 'Gives its Block first, then deals damage equal to all your Block.' } : { name: '+half Block', text: 'Adds half your Block to its damage.' }),
      s.burn > 0 && { name: `Burn ${s.burn}`, text: `Adds ${s.burn} turns of Burn (${burn} damage at the end of each turn).`, box: `${burn} damage at the end of each turn, for ${s.burn} turns.` },
      s.gain > 0 && { text: `Gives ${actions(s.gain)}.` },
      s.draw > 0 && { text: `Draws ${s.draw} card${s.draw === 1 ? '' : 's'}.` },
      s.heal > 0 && { text: `Heals ${s.heal} HP.` },
      s.weaken > 0 && { name: `Weaken ${s.weaken}`, text: `Lowers ${s.sweep ? 'every enemy’s' : 'the enemy’s'} next attack by ${s.weaken}.`, box: `${s.sweep ? 'Every' : 'The'} enemy’s next attack deals ${s.weaken} less damage.` },
      s.calm && { name: 'Doubles Weaken', text: 'Doubles whatever you’ve taken off the enemy’s next attack.' },
      s.feast > 0 && { name: `Kill: +${s.feast} max HP`, text: `If it defeats an enemy, you gain ${s.feast} max HP for the rest of the run.` },
      s.linger && { name: 'Keeps the mark', text: 'It can react, but the enemy keeps its old mark.' },
      s.once && { text: 'Can only be played once per fight.' },
    ];
  return list.filter((r): r is Rule => !!r);
}
/** What a card does in full sentences, where there is room to read. */
export const explain = (card: Face, burn = burnDamage({ relics: [] })): string[] => rules(card, burn).map(r => r.text).filter(Boolean);
/** The boxes beside a card you picked up: one for each thing on it that needs a word more. */
export const boxes = (card: Face, burn = burnDamage({ relics: [] })) => rules(card, burn)
  .flatMap(({ name, text, box = text }) => (name && box !== `${name}.` ? [{ name, text: box }] : []))
  .sort((a, b) => Number(b.name === 'Power') - Number(a.name === 'Power'));
/** The same boxes as lines, with whatever the card already says plainly: for the inspect window, which keyboard and controller open instead of picking a card up. */
export const detail = (card: Face, burn = burnDamage({ relics: [] })) => rules(card, burn).map(({ name, text, box = text }) => (name ? `<b>${name}</b><br>${box}` : text));
/** A hero's own card, in words. Never just "Exile card": in other card games, that is a card you lose when you play it. */
export const whose = (hero: string, sort = '') => `The ${HEROES[hero]!.name}’s ${sort}card`;
/** What kind of card it is, in a few words: its border says the same. */
export function kind(card: Face): string {
  const { hero, rarity, inert } = stats(card), sort = rarity === 'starter' ? 'starting ' : rarity === 'rare' ? 'rare ' : hero ? '' : 'common ';
  const words = inert ? 'Useless card' : hero ? whose(hero, sort) : `${sort[0]!.toUpperCase()}${sort.slice(1)}card`;
  return card.up ? `${words}, upgraded` : words;
}
/** The names several cards share. They stand out on the card. */
const NAMES = new RegExp(`\\b(Power|React(?=:)|Repeat|First(?=:)|Next turn|Grows|Hits back|Weaken(?:ed)?|Burn(?:ing)?|(?:${Object.values(HEROES).map(x => x.rule.unit).join('|')})s?)\\b`, 'g');
export const named = (line: string) => line.replace(NAMES, '<b>$1</b>');

/** Everything a layout may show about a card, already worked out. Layouts never look at the rules themselves. */
export interface CardModel {
  id: string; name: string; upgraded: boolean; rarity: string; /** X takes every action you have left. */ cost: number | 'X';
  /** The border color of a hero's own card, or nothing. */
  border: string;
  element: Element; elementName: string; key: (typeof ELEMENT_KEYS)[number]; inert: boolean;
  /** Null while there is no art. */
  picture: string | null;
  /** The main numbers, for layouts that show icons instead of sentences. */
  stats: { icon: string; value: number; label: string }[];
  /** Short rules text, one line each. */
  lines: string[];
  /** What `stats` does not already say, packed into as few lines as will fit on the card. Empty for a plain one. */
  extra: string[];
}
/** How wide each letter of the title font (Georgia) is, in hundredths of its size. Bold letters are about 18% wider. */
const LETTERS: Record<string, number> = Object.fromEntries('a50 b56 c45 d57 e48 f33 g51 h58 i29 j29 k54 l29 m88 n59 o54 p57 q56 r41 s43 t35 u58 v50 w74 x50 y49 z44 A67 B65 C64 D75 E65 F60 G73 H81 I39 J52 K69 L60 M93 N77 O74 P61 Q74 R70 S56 T62 U76 V67 W98 X71 Y62 Z60 061 143 256 355 456 553 657 750 860 957 +64 -37 :31 ,27 .27 ·28 ’23 %82 ×64 −64 =64'.split(' ').map(x => [[...x][0]!, Number(x.slice([...x][0]!.length))]));
const ems = (t: string) => [...t].reduce((n, c) => n + (c === ' ' ? 24 : LETTERS[c] ?? 60), 0) / 100;
/** The sizes a card in the hand is set in (`#hand .illustrated` in styles/nave.css), widest first: letters, the space taken off between them, and the room on the card, in cqw. */
const SIZES = { line: [[1.02, 0], [0.9, 0.03]], name: [[1.12, 0.02], [0.98, 0.04], [0.88, 0.04]] } as const, ROOM = 7.7;
/** Which of its sizes a line needs to stay on the card: 0 is the usual one. One more than there are if it never fits. */
export function sizeOf(t: string, kind: keyof typeof SIZES): number {
  const wide = kind === 'name' ? ems(t) * 1.18 : t.split(NAMES).reduce((n, x, i) => n + ems(x) * (i % 2 ? 1.18 : 1), 0), i = SIZES[kind].findIndex(([size, tight]) => wide * size - t.length * tight <= ROOM);
  return i < 0 ? SIZES[kind].length : i;
}
const fits = (t: string) => sizeOf(t, 'line') < SIZES.line.length;
/** Two short rules share a line up to about this many letters. */
const WIDE = 17;
/** Puts short rules next to each other, so a card seldom needs more than two lines. */
/** A line that would wrap is cut after its colon, not wherever it runs out. */
const pack = (list: string[]) => list.flatMap(t => (fits(t) ? [t] : t.split(/(?<=:) /))).reduce<string[]>((out, t) => {
  const last = out.at(-1);
  if (last && !last.endsWith(':') && !t.endsWith(':') && last.length + t.length + 3 <= WIDE) out[out.length - 1] = `${last} · ${t}`; else out.push(t);
  return out;
}, []);
export function cardModel(card: Face): CardModel {
  const s = stats(card), all = lines(card), shown = [s.damage && `${s.damage} damage`, s.block && `+${s.block} Block`];
  const stat = (icon: string, value: number, label: string) => (value ? [{ icon, value, label }] : []);
  return {
    id: card.id, name: cardName(card), upgraded: card.up, rarity: s.rarity, border: s.hero ? HEROES[s.hero]!.border : '', cost: s.all ? 'X' : s.cost, element: s.element, elementName: s.inert ? 'Sea Grit' : ELEMENTS[s.element]!, key: ELEMENT_KEYS[s.element], inert: !!s.inert,
    picture: artUrl(`cards/${card.id}`), lines: all, extra: pack(all.filter(t => !shown.includes(t))),
    stats: [...stat('attack', s.damage, 'damage'), ...stat('block', s.block, 'Block')],
  };
}
/** Class names every card carries: its layout, rarity and element. */
export const cardClass = (card: Face, layout = INTERFACE.cardLayout) => {
  const m = cardModel(card);
  return `card ${layout in LAYOUTS ? layout : 'classic'} rarity-${m.rarity} el-${m.key}${m.border ? ` own rim-${m.border}` : ''}`;
};
export const cardFace = (card: Face, layout = INTERFACE.cardLayout) => (LAYOUTS[layout] ?? LAYOUTS.classic!)(cardModel(card));
/** A card to look at, not to press. */
export const cardShown = (card: Face, layout?: string) => h('div', { class: cardClass(card, layout), html: cardFace(card, layout) });
export const cardLabel = (card: Face) => `${cardName(card)}, ${stats(card).inert ? 'no element' : ELEMENTS[stats(card).element]}, costs ${costText(card).toLowerCase()}. ${lines(card).join(', ')}`;

export function cardButton(card: Face, onclick: (e: MouseEvent) => void, extra: Record<string, unknown> = {}) {
  return h<HTMLButtonElement>('button', { class: cardClass(card), html: cardFace(card), onclick, 'aria-label': cardLabel(card), ...extra });
}

/** "10 → 14 damage", for the upgrade screen. */
export function upgradeText(card: Face): string {
  const a = stats({ id: card.id, up: false }), names: Record<string, string> = {
    damage: 'damage', block: 'Block', draw: 'cards drawn', cost: 'cost', weaken: 'Weaken', burn: 'Burn', perReaction: 'per reaction', heal: 'HP healed', gain: 'actions gained',
    vapor: 'times the damage with Vaporize', hits: 'hits', fan: 'times the Burn', ember: 'turns of Burn left', steal: 'damage per Weaken',
    growDamage: 'damage each time', growBlock: 'Block each time', answer: 'damage when you hit back', perCard: 'damage per card played', feast: 'max HP',
  };
  return Object.entries(a.upgrade).map(([k, v]) => k === 'next' ? `${later(a.next)} → ${later(v as CardStats['next'])} next turn` : k === 'spend' ? `${bonus(a.spend!)} → ${bonus(v as Bonus)} per broken ${unit(a.hero)}` : typeof v === 'object' ? `${bonus(a[k as 'onReact'], a.hero)} → ${bonus(v as Bonus, a.hero)} ${{ onReact: 'when it reacts', onSame: 'when it repeats', onBurn: 'on a burning enemy', onLow: 'on a weakened enemy' }[k] ?? 'as your first card'}` : `${a[k as 'damage']} → ${v} ${names[k] ?? k}`).join(', ');
}
