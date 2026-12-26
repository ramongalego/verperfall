// The Reactions window. How marks work on the left; every reaction on the right, starting with the ones this run can make.
import { REACTIONS } from '../content/elements.ts';
import { BRANDED } from '../content/enemies.ts';
import type { Element } from '../core/types.ts';
import { h } from './dom.ts';
import { glyph } from './icons.ts';

export interface GuideView {
  /** The elements met so far, or null to list everything alike. */
  met: Element[] | null;
  /** The hero's own rule. */
  own: { hero: string; name: string; text: string } | null;
  /** The hero's finisher: how it fills and what it does. */
  finisher: { name: string; text: string } | null;
  /** Names of the elements a run begins with. */
  start: string[];
  hand: number;
  /** Every use makes a reaction rest on the next turn: only in the practice duel. */
  strict: boolean;
  /** How much of a reaction is left this turn: 1, a half or 0. Only a fight knows. */
  left: (key: string) => number;
}

export function reactionGuide({ met, own, finisher, start, hand, strict, left }: GuideView) {
  const row = (a: Element, b: Element, name: string, text: string, now = 1) =>
    `<div class="${now ? '' : 'off'}"><i>${glyph(a)}${glyph(b)}</i><span><b>${name}${now === 0.5 ? ' ½' : ''}</b>${now ? text : strict ? 'Resting this turn' : 'Used up this turn'}</span></div>`;
  const pairs = Object.entries(REACTIONS).sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => ({ a: Number(k[0]) as Element, b: Number(k[1]) as Element, k, ...r }));
  const known = (p: { a: Element; b: Element }) => !met || (met.includes(p.a) && met.includes(p.b));
  const first = met?.[0] ?? 0, now = [...pairs.filter(known).map(p => row(p.a, p.b, p.name, left(p.k) === 0.5 ? p.weak : p.text, left(p.k))), row(first, first, 'Resonance', 'Same element: add 5 damage.')];
  const later = pairs.filter(p => !known(p)).map(p => row(p.a, p.b, p.name, p.text));
  const told = (list: [string, string][]) => list.map(([t, x]) => `<div><h3>${t}</h3><p>${x}</p></div>`).join('');
  const rules: [string, string][] = [
    ['Marks', 'A card leaves its element on the enemy. The next card reacts with that mark, then leaves its own. The order does not matter, and a mark stays between turns.'],
    strict ? ['Resting', 'A mixed reaction can repeat within a turn, but adds nothing on the next. Resonance never rests.'] : ['Repeats', 'The same mixed reaction works at half strength the second time in a turn, then not at all. Every turn starts afresh. Resonance never weakens.'],
    ...(met ? [['Enemies', 'Weakening an enemy on a turn without an attack takes at most half off its next one. Freeze stops an enemy once, then only halves its attack. Bosses it only halves.'] as [string, string]] : []),
    ...(own ? [[`${own.hero} · ${own.name}`, own.text] as [string, string]] : []),
    ...(finisher ? [[finisher.name, finisher.text] as [string, string]] : []),
  ];
  const more: [string, string][] = [
    ...(met ? [['On you', `Some enemies and the high tide leave an element on you. While it is there, attacks hurt ${BRANDED} more. A card that gives Block washes it off.`] as [string, string]] : []),
    ['Block and cards', `Block ends after the enemy attacks. Armour lasts one of your turns. You draw back up to ${hand} cards, can hold nine, and can keep one.`],
  ];
  return h('div.guide', { html: `<h2>Elemental reactions</h2><div class="rules">${told(rules)}</div>`
    + `<div class="all"><h3>${met ? 'In this run' : 'All reactions'}</h3><div class="pairs now ${now.length > 4 ? '' : 'big'}">${now.join('')}</div>`
    + (later.length ? `<h3>When other elements join</h3><div class="pairs later">${later.join('')}</div>` : '')
    + (met ? '' : `<p>Runs begin with ${start.slice(0, -1).join(', ')} and ${start.at(-1)}. The other elements join one at a time.</p>`) + `<div class="more">${told(more)}</div></div>` });
}
