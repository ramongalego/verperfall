// The Reactions window. How marks work on the left; every reaction on the right, starting with the ones this run can make.
import { REACTIONS } from '../content/elements.ts';
import type { Element } from '../core/types.ts';
import { h } from './dom.ts';
import { glyph } from './icons.ts';

export interface GuideView {
  /** The elements met so far, or null to list everything alike. */
  met: Element[] | null;
  /** The hero's own rule. */
  own: { hero: string; name: string; text: string } | null;
  /** Names of the elements a run begins with. */
  start: string[];
  hand: number;
  /** Whether a reaction rests this turn. Only a fight knows. */
  resting: (key: string) => boolean;
}

export function reactionGuide({ met, own, start, hand, resting }: GuideView) {
  const row = (a: Element, b: Element, name: string, text: string, off = false) =>
    `<div class="${off ? 'off' : ''}"><i>${glyph(a)}${glyph(b)}</i><span><b>${name}</b>${off ? 'Resting this turn' : text}</span></div>`;
  const pairs = Object.entries(REACTIONS).sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => ({ a: Number(k[0]) as Element, b: Number(k[1]) as Element, k, ...r }));
  const known = (p: { a: Element; b: Element }) => !met || (met.includes(p.a) && met.includes(p.b));
  const first = met?.[0] ?? 0, now = [...pairs.filter(known).map(p => row(p.a, p.b, p.name, p.text, resting(p.k))), row(first, first, 'Resonance', 'Same element: add 5 damage.')];
  const later = pairs.filter(p => !known(p)).map(p => row(p.a, p.b, p.name, p.text));
  const rules: [string, string][] = [
    ['Marks', 'A card leaves its element on the enemy. The next card reacts with that mark, then leaves its own. The order does not matter. A card reacts once, whatever it costs, and a mark stays between turns.'],
    ['Resting', 'A mixed reaction can repeat within a turn, then rests for the next one. Resonance never rests.'],
    ...(met ? [['Enemies', 'Every enemy attacks harder each turn it is alive. Freeze cancels its turn the first time, and only halves its attack after that.'] as [string, string]] : []),
    ...(own ? [[`${own.hero} · ${own.name}`, own.text] as [string, string]] : []),
    ['Block and cards', `Block ends after the enemy attacks. Armour lasts one of your turns. You draw back up to ${hand} cards, can hold nine, and can keep one.`],
  ];
  return h('div.guide', { html: `<h2>Elemental reactions</h2><div class="rules">${rules.map(([t, x]) => `<h3>${t}</h3><p>${x}</p>`).join('')}</div>`
    + `<div class="all"><h3>${met ? 'In this run' : 'All reactions'}</h3><div class="pairs now ${now.length > 4 ? '' : 'big'}">${now.join('')}</div>`
    + (later.length ? `<h3>When other elements join</h3><div class="pairs later">${later.join('')}</div>` : '')
    + (met ? '' : `<p>Runs begin with ${start.slice(0, -1).join(', ')} and ${start.at(-1)}. The other elements join one at a time.</p>`) + '</div>' });
}
