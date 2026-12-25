// The pieces around the fighters: health bars, intent, traits, reaction panel. Each takes plain values and returns markup,
// so any of them can be redesigned here without opening battle.ts.
import type { Element } from '../core/types.ts';
import { ELEMENT_KEYS } from '../art/settings.ts';
import { ELEMENTS } from '../content/elements.ts';
import { h } from './dom.ts';
import { glyph, icon } from './icons.ts';

/** A health bar with a status tag, the current amount, and a striped part for what is about to be lost. */
export class HealthBar {
  readonly el: HTMLElement;
  private max = 1;
  constructor(tag: string, name: string) { this.el = h(`div${tag}.health`, { html: `<div class="tag"></div><div class="row${name.length > 14 ? ' long' : ''}">${name}<em></em><span></span></div><i><u></u><b></b><s></s></i>` }); }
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

export interface IntentView { frozen: boolean; attack: number; guard: number; extra: string; /** `extra` in a word or two. */ word: string; lost: string; /** What it will attack for a turn later. */ next: number }
export const intentFace = (v: IntentView) => (v.frozen ? icon('ice', { style: 'color:var(--ice)' }) : `${icon('attack')}${v.attack}${v.guard ? icon('block') + v.guard : ''}${v.word ? `<b class="plus">${v.word}</b>` : ''}`)
  + `<small>next ${v.next}</small><span>${v.frozen ? 'Frozen. It skips this turn.' : `Attack for ${v.attack}. ${v.guard ? `Gain ${v.guard} armour. ` : ''}${v.extra} ${v.lost}`} Next turn it attacks for ${v.next}, as things stand.</span>`;

export interface TraitView { name: string; note: string; text: string; hot: boolean }
export const traitList = (traits: TraitView[]) => traits.map(t => `<div class="${t.hot ? 'hot' : ''}">${t.name} ${t.note}<span>${t.text}</span></div>`).join('');

export interface ComboView { element: Element; name: string; text: string; left: number; inHand: boolean }
export const reactionPanel = (mark: Element, combos: ComboView[]) => `<div class="head">${glyph(mark)}${ELEMENTS[mark]} + next card<small>◆ In hand</small></div>`
  + combos.map(c => `<div class="combo ${c.left ? '' : 'cool'} ${c.inHand ? 'live' : ''}">${glyph(c.element)}<strong>${ELEMENTS[c.element]}</strong><span>→</span><div class="effect"><b>${c.name}${c.left === 1 ? '' : c.left ? ' ½' : ' spent'}</b>${c.left ? c.text : 'No bonus this turn'}</div><span class="held">${c.inHand ? '◆' : ''}</span></div>`).join('');

export const actionCount = (left: number) => `${left}<small> action${left === 1 ? '' : 's'}</small>`;
/** One diamond per action. Those beyond a usual turn are gold. */
export const actionDots = (left: number, each: number) => Array.from({ length: Math.max(left, each) }, (_, i) => `<i class="${i < left ? 'on' : ''} ${i >= each ? 'more' : ''}"></i>`).join('');
/** The hero's links, broken from the left. */
/** `hues` holds the element that broke each link, where it is known. */
export const chainLinks = (broken: number, links: number, hues: Element[] = []) => Array.from({ length: links }, (_, i) =>
  `<i class="${i < broken ? `broken${hues[i] === undefined ? '' : ` el-${ELEMENT_KEYS[hues[i]]}`}` : ''}"></i>`).join('');
export interface NoticeView { element: Element | null; text: string }
/** What is coming, above the End turn button. */
export const notices = (list: NoticeView[]) => list.map(n => `<div class="${n.element === null ? 'dim' : ''}">${n.element === null ? '' : glyph(n.element)}${n.text}</div>`).join('');
/** Two enemies leave less room, so there the names go in front of their traits. */
/** What is special about this fight, one line each. */
export const ruleLines = (rules: { name: string; text: string }[]) => rules.map(r => `<p><b>${r.name}</b>${r.text}</p>`).join('');
