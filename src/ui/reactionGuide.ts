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
  /** What a reaction does in this run, with its relics counted in. `same` is Resonance. */
  text: (key: string, weak: boolean) => string;
}

export function reactionGuide({ met, own, finisher, start, hand, strict, left, text }: GuideView) {
  const row = (a: Element, b: Element, name: string, text: string, now = 1) =>
    `<div class="${now ? '' : 'off'}"><i>${glyph(a)}${glyph(b)}</i><span><b>${name}${now === 0.5 ? ' ½' : ''}</b>${now ? text : strict ? 'Resting this turn' : 'Used up this turn'}</span></div>`;
  const pairs = Object.entries(REACTIONS).sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => ({ a: Number(k[0]) as Element, b: Number(k[1]) as Element, k, ...r }));
  const known = (p: { a: Element; b: Element }) => !met || (met.includes(p.a) && met.includes(p.b));
  const first = met?.[0] ?? 0, now = [...pairs.filter(known).map(p => row(p.a, p.b, p.name, text(p.k, left(p.k) === 0.5), left(p.k))), row(first, first, 'Resonance', `Same element twice: ${text('same', false)}`)];
  const later = pairs.filter(p => !known(p)).map(p => row(p.a, p.b, p.name, text(p.k, false)));
  const told = (list: [string, string][]) => list.map(([t, x]) => `<div><h3>${t}</h3><p>${x}</p></div>`).join('');
  const rules: [string, string][] = [
    ['Marks', 'Each card marks the enemy with its element. The next card reacts with that mark, then leaves its own. Order doesn’t matter. Marks stay between turns.'],
    strict ? ['Resting', 'A reaction you use this turn gives no bonus next turn. Resonance always works.'] : ['Repeats', 'Each turn, a reaction works fully once, at half strength the second time, then not at all. Resonance always works.'],
    ...(met ? [['Freeze', 'Works once on each enemy. After that, it only halves the attack. On bosses, it always only halves.'], ['Next attack', 'On a turn without an attack, you lower the enemy’s next one instead, by half at most.']] as [string, string][] : []),
    ...(own ? [[`${own.hero} · ${own.name}`, own.text] as [string, string]] : []),
    ...(finisher ? [[finisher.name, finisher.text] as [string, string]] : []),
  ];
  const more: [string, string][] = [
    ...(met ? [['On you', `Some enemies and the High Tide leave an element on you. You take ${BRANDED} more damage from attacks until you play a card with Block.`] as [string, string]] : []),
    ['Block and cards', `Block lasts until your next turn. Enemy armor lasts for one of your turns. You draw up to ${hand} cards a turn. You can hold 9 and keep 1.`],
  ];
  return h('div.guide', { html: `<h2>Elemental reactions</h2><div class="rules">${told(rules)}</div>`
    + `<div class="all"><h3>${met ? 'In this run' : 'All reactions'}</h3><div class="pairs now ${now.length > 4 ? '' : 'big'}">${now.join('')}</div>`
    + (later.length ? `<h3>Other elements</h3><div class="pairs later">${later.join('')}</div>` : '')
    + (met ? '' : `<p>You start a run with ${start.slice(0, -1).join(', ')} and ${start.at(-1)}. You find the others along the way.</p>`) + `<div class="more">${told(more)}</div></div>` });
}
