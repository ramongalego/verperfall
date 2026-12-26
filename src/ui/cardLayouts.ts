// How a card is put together. A layout is a function from a CardModel to HTML, built from the parts below.
// To make a new look: add a layout here, style it in styles/cards.css, and name it in art/settings/interface.json.
import type { CardModel } from './card.ts';
import { glyph, icon } from './icons.ts';

/** The separate pieces. Each can be placed, restyled or left out on its own. */
export const parts = {
  cost: (m: CardModel) => `<span class="cost c${m.cost}">${m.cost}</span>`,
  name: (m: CardModel) => `<span class="name${m.upgraded ? ' up' : ''}${m.name.length > 12 ? ' long' : ''}">${m.name}</span>`,
  picture: (m: CardModel) => m.picture ? `<span class="picture" style="background-image:url('${m.picture}')"></span>` : `<span class="picture todo">${m.inert ? '' : glyph(m.element)}<small>cards/${m.id}</small></span>`,
  /** Shows ui/card-frame-<rarity> when that image exists. */
  frame: () => '<span class="frame"></span>',
  elementIcon: (m: CardModel) => m.inert ? '' : `<span class="element">${glyph(m.element)}</span>`,
  elementName: (m: CardModel) => `<span class="element">${m.elementName.toUpperCase()}</span>`,
  stats: (m: CardModel) => !m.stats.length ? '' : `<span class="stats">${m.stats.map(s => `<span data-stat="${s.icon}">${icon(s.icon, { label: s.label })}${s.value}</span>`).join('')}</span>`,
  rules: (m: CardModel) => `<span class="rules${m.lines.length > 2 || m.lines.some(t => t.length > 14) ? ' tight' : ''}">${m.lines.map(t => `<span>${t}</span>`).join('')}</span>`,
  /** What the icons don't say. Always on the card: nobody should have to point at it to learn what it does. */
  about: (m: CardModel) => (m.extra.length ? `<span class="about">${m.extra.map(t => `<span class="${t.length + (t.match(/[mw]/gi)?.length ?? 0) > 17 ? 'long' : ''}">${t}</span>`).join('')}</span>` : ''),
};

export const LAYOUTS: Record<string, (m: CardModel) => string> = {
  classic: m => parts.cost(m) + parts.name(m) + parts.picture(m) + parts.elementName(m) + parts.rules(m) + parts.frame(),
  illustrated: m => parts.picture(m) + parts.frame() + (m.cost === 1 ? '' : parts.cost(m)) + parts.elementIcon(m) + `<span class="foot">${parts.name(m)}${parts.stats(m)}${parts.about(m)}</span>`,
};
