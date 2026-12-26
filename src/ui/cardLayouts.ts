// How a card is put together. A layout is a function from a CardModel to HTML, built from the parts below.
// To make a new look: add a layout here, style it in styles/cards.css, and name it in art/settings/interface.json.
import { named, sizeOf, type CardModel } from './card.ts';
import { glyph, icon } from './icons.ts';

/** The separate pieces. Each can be placed, restyled or left out on its own. */
export const parts = {
  cost: (m: CardModel) => `<span class="cost c${m.cost}">${m.cost}</span>`,
  name: (m: CardModel) => `<span class="name${m.upgraded ? ' up' : ''}${['', ' long', ' longest'][Math.min(2, sizeOf(m.name, 'name'))]}">${m.name}</span>`,
  picture: (m: CardModel) => m.picture ? `<span class="picture" style="background-image:url('${m.picture}')"></span>` : `<span class="picture todo">${m.inert ? '' : glyph(m.element)}<small>cards/${m.id}</small></span>`,
  /** A rare card of a hero's own has a thin line in the hero's color inside its gold border. */
  line: (m: CardModel) => (m.border && m.rarity === 'rare' ? '<span class="line"></span>' : ''),
  elementIcon: (m: CardModel) => m.inert ? '' : `<span class="element">${glyph(m.element)}</span>`,
  elementName: (m: CardModel) => `<span class="element">${m.elementName.toUpperCase()}</span>`,
  stats: (m: CardModel) => !m.stats.length ? '' : `<span class="stats">${m.stats.map(s => `<span data-stat="${s.icon}">${icon(s.icon, { label: s.label })}${s.value}</span>`).join('')}</span>`,
  rules: (m: CardModel) => `<span class="rules${m.lines.length > 2 || m.lines.some(t => t.length > 14) ? ' tight' : ''}">${m.lines.map(t => `<span>${t}</span>`).join('')}</span>`,
  /** What the icons don't say. Always on the card: nobody should have to point at it to learn what it does. */
  about: (m: CardModel) => (m.extra.length ? `<span class="about">${m.extra.map(t => `<span class="${sizeOf(t, 'line') ? 'long' : ''}">${named(t)}</span>`).join('')}</span>` : ''),
};

export const LAYOUTS: Record<string, (m: CardModel) => string> = {
  classic: m => parts.cost(m) + parts.name(m) + parts.picture(m) + parts.elementName(m) + parts.rules(m),
  illustrated: m => parts.picture(m) + parts.line(m) + (m.cost === 1 ? '' : parts.cost(m)) + parts.elementIcon(m) + `<span class="foot">${parts.name(m)}${parts.stats(m)}${parts.about(m)}</span>`,
};
