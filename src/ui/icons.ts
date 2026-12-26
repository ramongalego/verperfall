import { icons } from 'virtual:art-files';
import type { Element } from '../core/types.ts';
import { ELEMENT_KEYS } from '../art/settings.ts';
import { ELEMENTS } from '../content/elements.ts';
import { artUrl } from './assets.ts';

/** An icon from public/art/icons/. SVGs are placed in the page, so `currentColor` in the file follows the text colour. */
export function icon(name: string, { label = '', cls = '', style = '' } = {}): string {
  const attrs = `class="icon ${cls}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}${style ? ` style="${style}"` : ''}`;
  const svg = icons[name];
  if (svg) return svg.slice(svg.indexOf('<svg')).trim().replace(/<svg([^>]*)>/, (_, own: string) => `<svg ${attrs}${own.replace(/\s(?:class|style|width|height|id|role|aria-[\w-]+)="[^"]*"/g, '')}>`);
  const url = artUrl(`icons/${name}`);
  // Stand-in: the first letter in a circle.
  return url ? `<img ${attrs} src="${url}" alt="">` : `<svg ${attrs} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-dasharray="3 2"/><text x="12" y="17" text-anchor="middle" font-size="14" fill="currentColor">${name[0]!.toUpperCase()}</text></svg>`;
}
export const glyph = (m: Element) => icon(ELEMENT_KEYS[m], { cls: 'sym', label: ELEMENTS[m], style: `color:var(--${ELEMENT_KEYS[m]})` });
/** A gothic niche for a hero, an upgrade or a surprise to stand in. The outline takes the text colour. */
export const niche = (w: number, tall: number) => `<svg viewBox="0 0 ${w} ${tall}" aria-hidden="true"><path d="M1 ${tall - 1}V${tall * .42}C1 ${tall * .24} ${w * .24} ${tall * .1} ${w / 2} 1C${w * .76} ${tall * .1} ${w - 1} ${tall * .24} ${w - 1} ${tall * .42}V${tall - 1}Z"/></svg>`;
