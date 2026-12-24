// The pieces around the fighters: health bars, intent, traits, reaction panel. Each takes plain values and returns markup,
// so any of them can be redesigned here without opening battle.ts.
import type { Element } from '../core/types.ts';
import { ELEMENTS } from '../content/elements.ts';
import { h } from './dom.ts';
import { glyph, icon } from './icons.ts';

/** A health bar with a status tag, the current amount, and a striped part for what is about to be lost. */
export class HealthBar {
  readonly el: HTMLElement;
  private max = 1;
  constructor(tag: string, name: string) { this.el = h(`div${tag}.health`, { html: `<div class="tag"></div><div class="row">${name}<em></em><span></span></div><i><u></u><b></b><s></s></i>` }); }
  private get(q: string) { return this.el.querySelector<HTMLElement>(q)!; }
  set(now: number, max = this.max, status = '') {
    this.max = max;
    this.get('.tag').textContent = status;
    this.get('.row span').textContent = `${now} / ${max}`;
    for (const q of ['u', 'i b']) this.get(q).style.width = `${(now / max) * 100}%`;
  }
  /** Marks `amount` of the current health as threatened. 0 clears it. */
  threaten(now: number, amount: number) {
    const s = this.get('s').style;
    s.left = `${((now - amount) / this.max) * 100}%`; s.width = `${(amount / this.max) * 100}%`;
  }
  /** Marks what the coming attack will take, and says how much. */
  warn(now: number, amount: number) { this.threaten(now, amount); this.get('em').textContent = amount ? `−${amount}` : ''; }
}

export interface IntentView { frozen: boolean; attack: number; guard: number; extra: string; lost: string }
export const intentFace = (v: IntentView) => (v.frozen ? icon('ice', { style: 'color:var(--ice)' }) : `${icon('attack')}${v.attack}${v.guard ? icon('block') + v.guard : ''}${v.extra ? '<b class="plus">+</b>' : ''}`)
  + `<span>${v.frozen ? 'Frozen. It skips this turn.' : `Attack for ${v.attack}. ${v.guard ? `Gain ${v.guard} armour. ` : ''}${v.extra} ${v.lost}`}</span>`;

export interface TraitView { name: string; note: string; text: string; hot: boolean }
export const traitList = (traits: TraitView[]) => traits.map(t => `<div class="${t.hot ? 'hot' : ''}">${t.name} ${t.note}<span>${t.text}</span></div>`).join('');

export interface ComboView { element: Element; name: string; text: string; resting: boolean; inHand: boolean }
export const reactionPanel = (mark: Element, combos: ComboView[]) => `<div class="head">${glyph(mark)}${ELEMENTS[mark]} + next card<small>◆ In hand</small></div>`
  + combos.map(c => `<div class="combo ${c.resting ? 'cool' : ''} ${c.inHand ? 'live' : ''}">${glyph(c.element)}<strong>${ELEMENTS[c.element]}</strong><span>→</span><div class="effect"><b>${c.name}${c.resting ? ' · Cooling' : ''}</b>${c.resting ? 'Resting' : c.text}</div><span class="held">${c.inHand ? '◆' : ''}</span></div>`).join('');

export const actionCount = (left: number, each: number) => `${left}<small> / ${each}</small>`;
export const actionDots = (left: number, most: number) => Array.from({ length: most }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('');
export const introCard = (enemies: { name: string; traits: { name: string; text: string }[] }[]) => enemies.map(d => `<h2>${d.name}</h2>${d.traits.map(t => `<p><b>${t.name}</b> ${t.text}</p>`).join('')}`).join('');
