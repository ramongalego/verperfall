import { cardName, POWER_LINE, POWERS, stats } from '../content/cards.ts';
import { ELEMENT_KEYS, INTERFACE } from '../art/settings.ts';
import { ELEMENTS } from '../content/elements.ts';
import { HEROES } from '../content/heroes.ts';
import { burnDamage } from '../core/combat.ts';
import type { Bonus, CardInst, Element } from '../core/types.ts';
import { artUrl, hasArt } from './assets.ts';
import { LAYOUTS } from './cardLayouts.ts';
import { h } from './dom.ts';

type Face = Pick<CardInst, 'id' | 'up'>;
export const actions = (n: number) => `${n} action${n === 1 ? '' : 's'}`;

/** What the card's hero calls the points on their meter, and how a card says it gives some. */
const unit = (hero?: string) => (hero ? HEROES[hero]!.rule.unit : '');
const gains = (n: number, hero?: string) => (hero ? `${HEROES[hero]!.rule.gain} ${n} ${unit(hero)}${n === 1 ? '' : 's'}` : '');
const bonus = (b: Bonus, hero?: string) => [b.damage ? `+${b.damage} damage` : '', b.block ? `+${b.block} Block` : '', b.draw ? `Draw ${b.draw}` : '', b.burn ? `Burn ${b.burn} turns` : '', b.meter ? gains(b.meter, hero) : ''].filter(Boolean).join(', ');
const when = (name: string, b: Bonus, hero?: string) => (Object.keys(b).length ? `${name}: ${bonus(b, hero)}` : '');

/** The two or three short lines printed on the card. */
function lines(card: Face): string[] {
  const s = stats(card);
  if (s.inert) return ['No effect', 'Play to remove'];
  return [
    s.power ? 'Power' : '', s.power ? POWER_LINE[s.power] : '',
    s.damage ? `${s.damage} damage` : s.blockDamage ? 'Damage = Block' : '',
    s.freeze ? 'Freeze all' : '',
    s.sweep && s.damage ? 'Hits all' : '',
    s.block ? `+${s.block} Block` : '',
    s.draw ? `Draw ${s.draw}` : '',
    s.gain ? `+${actions(s.gain)}` : '',
    s.heal ? `Heal ${s.heal}` : '',
    s.selfHurt ? `Lose ${s.selfHurt} HP` : '',
    s.meter ? gains(s.meter, s.hero) : '',
    when('React', s.onReact, s.hero), when('Repeat', s.onSame, s.hero), when('First', s.opener, s.hero),
    // The full card text says what is added; here the main number above it already does.
    s.spend ? `+${Object.values(s.spend)[0]} per ${unit(s.hero)} spent` : '',
    s.burn ? `Burn ${s.burn} turns` : '',
    s.perReaction ? `+${s.perReaction} per reaction` : '',
    s.streak ? `+${s.streak} per ${ELEMENTS[s.element]}` : '',
    s.blockDamage && s.damage ? '+half Block' : '',
    s.weaken ? `${s.sweep && !s.damage ? 'All attack' : 'Attack'} −${s.weaken}` : '',
    s.linger ? 'Keeps the mark' : '',
    s.once ? 'Once per fight' : '',
  ].filter(Boolean);
}

/** The same rules in full sentences, for the inspect window. */
export function explain(card: Face, burn = burnDamage({ relics: [] })): string[] {
  const s = stats(card), el = ELEMENTS[s.element];
  if (s.inert) return ['A useless card. Play it to remove it for this fight. It leaves no mark, so it won’t break up your reactions.'];
  return [
    s.sweep ? `${s.damage ? 'Hits' : 'Affects'} every enemy and reacts with each one’s mark.` : '',
    s.freeze ? 'Enemies skip their turn. Bosses and enemies frozen before have their attack halved instead.' : '',
    s.power ? `${POWERS[s.power]} Lasts all fight.` : '',
    Object.keys(s.onReact).length ? `If it causes a reaction: ${bonus(s.onReact, s.hero)}.` : '',
    Object.keys(s.onSame).length ? `If the enemy is already marked with ${el}: ${bonus(s.onSame)}.` : '',
    Object.keys(s.opener).length ? `If it’s your first card this turn: ${bonus(s.opener, s.hero)}.` : '',
    s.meter ? `${gains(s.meter, s.hero)}.` : '',
    s.spend ? `Spends all broken ${unit(s.hero)}s: ${bonus(s.spend)} for each.` : '',
    s.selfHurt ? `Costs you ${s.selfHurt} HP, but can’t kill you.` : '',
    s.perReaction ? `+${s.perReaction} damage for each reaction so far this turn.` : '',
    s.streak ? `+${s.streak} damage for each ${el} card played before it this turn.` : '',
    s.blockDamage === 1 ? 'Gives its Block first, then deals damage equal to all your Block.' : s.blockDamage ? 'Adds half your Block to its damage.' : '',
    s.burn ? `Adds ${s.burn} turns of Burn (${burn} damage at the end of each turn).` : '',
    s.gain ? `Gives ${actions(s.gain)}.` : '',
    s.draw ? `Draws ${s.draw} card${s.draw === 1 ? '' : 's'}.` : '',
    s.heal ? `Heals ${s.heal} HP.` : '',
    s.weaken ? `Lowers ${s.sweep ? 'every enemy’s' : 'the enemy’s'} next attack by ${s.weaken}.` : '',
    s.linger ? 'It can react, but the enemy keeps its old mark.' : '',
    s.once ? 'Can only be played once per fight.' : '',
  ].filter(Boolean);
}

/** Everything a layout may show about a card, already worked out. Layouts never look at the rules themselves. */
export interface CardModel {
  id: string; name: string; upgraded: boolean; rarity: string; cost: number;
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
/** About how many letters fit on one line of a card. */
const WIDE = 17;
/** Puts short rules next to each other, so a card seldom needs more than two lines. */
const pack = (list: string[]) => list.flatMap(t => (t.length > WIDE + 3 ? t.split(/(?<=:) /) : [t])).reduce<string[]>((out, t) => {
  const last = out.at(-1);
  if (last && last.length + t.length + 3 <= WIDE) out[out.length - 1] = `${last} · ${t}`; else out.push(t);
  return out;
}, []);
export function cardModel(card: Face): CardModel {
  const s = stats(card), all = lines(card), shown = [s.damage && `${s.damage} damage`, s.block && `+${s.block} Block`];
  const stat = (icon: string, value: number, label: string) => (value ? [{ icon, value, label }] : []);
  return {
    id: card.id, name: cardName(card), upgraded: card.up, rarity: s.rarity, cost: s.cost, element: s.element, elementName: s.inert ? 'Sea Grit' : ELEMENTS[s.element]!, key: ELEMENT_KEYS[s.element], inert: !!s.inert,
    picture: artUrl(`cards/${card.id}`), lines: all, extra: pack(all.filter(t => !shown.includes(t))),
    stats: [...stat('attack', s.damage, 'damage'), ...stat('block', s.block, 'Block')],
  };
}
/** Class names every card carries: its layout, rarity and element. */
export const cardClass = (card: Face, layout = INTERFACE.cardLayout) => {
  const m = cardModel(card);
  return `card ${layout in LAYOUTS ? layout : 'classic'} rarity-${m.rarity} el-${m.key}${hasArt(`ui/card-frame-${m.rarity}`) ? ' framed' : ''}`;
};
export const cardFace = (card: Face, layout = INTERFACE.cardLayout) => (LAYOUTS[layout] ?? LAYOUTS.classic!)(cardModel(card));
/** A card to look at, not to press. */
export const cardShown = (card: Face, layout?: string) => h('div', { class: cardClass(card, layout), html: cardFace(card, layout) });
export const cardLabel = (card: Face) => `${cardName(card)}, ${stats(card).inert ? 'no element' : ELEMENTS[stats(card).element]}, costs ${actions(stats(card).cost)}. ${lines(card).join(', ')}`;

export function cardButton(card: Face, onclick: (e: MouseEvent) => void, extra: Record<string, unknown> = {}) {
  return h<HTMLButtonElement>('button', { class: cardClass(card), html: cardFace(card), onclick, 'aria-label': cardLabel(card), ...extra });
}

/** "10 → 14 damage", for the upgrade screen. */
export function upgradeText(card: Face): string {
  const a = stats({ id: card.id, up: false }), names: Record<string, string> = {
    damage: 'damage', block: 'Block', draw: 'cards drawn', cost: 'cost', weaken: 'attack reduction', burn: 'burn turns', perReaction: 'per reaction', streak: `per ${ELEMENTS[a.element]} card`, heal: 'HP healed', gain: 'actions gained',
  };
  return Object.entries(a.upgrade).map(([k, v]) => k === 'spend' ? `${bonus(a.spend!)} → ${bonus(v as Bonus)} per broken ${unit(a.hero)}` : typeof v === 'object' ? `${bonus(a[k as 'onReact'], a.hero)} → ${bonus(v as Bonus, a.hero)} ${{ onReact: 'when it reacts', onSame: 'when it repeats' }[k] ?? 'as your first card'}` : `${a[k as 'damage']} → ${v} ${names[k] ?? k}`).join(', ');
}
