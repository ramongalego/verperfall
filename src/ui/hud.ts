// The pieces around the fighters: health bars, the signs above enemies, the symbols under them, the reaction panel. Each takes plain values and returns markup,
// so any of them can be redesigned here without opening battle.ts.
import type { Element, Special, Trait } from '../core/types.ts';
import { ELEMENT_KEYS } from '../art/settings.ts';
import { ELEMENTS } from '../content/elements.ts';
import { BRANDED, specialText } from '../content/enemies.ts';
import { h } from './dom.ts';
import { glyph, icon } from './icons.ts';

/** A health bar: who it is (only shown while they are new, or pointed at), the current amount, and a striped part for what is about to be lost. */
export class HealthBar {
  readonly el: HTMLElement;
  private max = 1;
  constructor(tag: string, name: string) { this.el = h(`div${tag}.health`, { html: `<div class="row"><b class="who">${name}</b><em></em><span></span></div><i><u></u><b></b><s></s></i><div class="armour" hidden></div>` }); }
  private get(q: string) { return this.el.querySelector<HTMLElement>(q)!; }
  set(now: number, max = this.max, armour = 0) {
    this.max = max;
    const shield = this.get('.armour');
    shield.hidden = !armour; shield.textContent = String(armour); shield.setAttribute('aria-label', `${armour} armour`);
    this.get('.row span').textContent = `${now} / ${max}`;
    for (const q of ['u', 'i b']) this.get(q).style.width = `${(now / max) * 100}%`;
  }
  /** Marks `amount` of the current health as threatened. 0 clears it. */
  threaten(now: number, amount: number) {
    const s = this.get('s').style;
    s.left = `${((now - amount) / this.max) * 100}%`; s.width = `${(amount / this.max) * 100}%`;
  }
  /** Marks what the coming attack will take, and says how much. */
  warn(now: number, amount: number) {
    const deadly = amount > 0 && amount >= now;
    this.threaten(now, amount); this.el.classList.toggle('deadly', deadly);
    this.get('em').textContent = amount ? `${deadly ? 'Deadly ' : ''}−${amount}` : '';
  }
}

/** What an enemy is about to do. `attack` is null on a turn without one. */
export interface SignView { frozen: boolean; attack: number | null; guard: number; what: Special; /** What it will attack for a turn later, 0 if it won't. */ next: number }
/** What it does besides attacking, as symbols. Next to an attack they stand alone, so the only number there is the damage. */
function deeds({ guard, what }: SignView, bare: boolean) {
  const one = (name: string, tone: string, n: string) => `<b class="${tone}">${name}${bare ? '' : n}</b>`;
  return [
    guard ? one(icon('block'), 'guard', `${guard}`) : '', what.grow ? one(icon('grow'), 'grow', `+${what.grow}`) : '', what.heal ? one(icon('heal'), 'heal', `+${what.heal}`) : '',
    what.grit ? one(icon('curse'), 'curse', `${what.grit}`) : '', what.sap ? one(icon('sap'), 'curse', `−${what.sap}`) : '',
    what.mark === undefined ? '' : one(glyph(what.mark), 'curse', `+${BRANDED}`),
  ].join('');
}
/** Red and large only for an attack. An enemy winding up shows the coming blow, faded. */
export const signFace = (v: SignView) => v.frozen ? icon('ice', { style: 'color:var(--ice)' })
  : v.attack !== null ? `<b class="hit${v.attack >= 35 ? ' huge' : v.attack >= 20 ? ' big' : ''}">${icon('attack')}${v.attack}</b>${deeds(v, true)}`
  : deeds(v, false) || `<b>${icon('wait')}</b><b class="soon">${icon('attack')}${v.next}</b>`;
/** The same in words. */
export function signText(v: SignView, lost: string): string {
  const next = v.next ? `Next turn it attacks for ${v.next}, as things stand.` : 'Next turn it does not attack.';
  if (v.frozen) return `Frozen. It skips this turn. ${next}`;
  const deed = [v.guard ? `Raises ${v.guard} armour.` : '', specialText(v.what)].filter(Boolean).join(' ');
  return v.attack === null ? `${deed ? `No attack this turn. ${deed}` : 'It winds up. No attack this turn.'} ${next}` : `Attacks for ${v.attack}. ${deed} ${lost} ${next}`;
}

/** The symbol for each rule an enemy can have. Those about one element use the element's own. */
const SYMBOLS: Partial<Record<Trait['t'], string>> = {
  remark: 'cycle', fizzle: 'snuff', shell: 'shell', toll: 'bell', enrage: 'fury', thorns: 'thorns', veil: 'veil', grudge: 'grudge', restless: 'frenzy', plate: 'plate', leech: 'leech',
  smother: 'smother', fuse: 'fuse', crack: 'crack', pierce: 'pierce', guard: 'ward', bond: 'bond', mourn: 'grief', mend: 'mend', rebirth: 'rebirth',
};
/** A rule or a state under a health bar: a symbol, a number if there is one, and the words when you point at it. */
export interface TokenView {
  icon: string; /** Colours the symbol. */ element?: Element | null; /** A card's picture instead of a symbol. */ picture?: string | null;
  note: string; name: string; text: string; /** One line beside it, while it is new. */ brief?: string; hot?: boolean;
}
export const traitToken = (t: Trait, element: Element | null, view: Omit<TokenView, 'icon' | 'element' | 'name'>): TokenView =>
  ({ ...view, name: t.name, element, icon: SYMBOLS[t.t] ?? (element === null ? 'attack' : ELEMENT_KEYS[element]) });
export const tokens = (list: TokenView[]) => list.map(t => `<div class="token${t.hot ? ' hot' : ''}"><i class="${t.element == null ? `is-${t.icon}` : `el-${ELEMENT_KEYS[t.element]}`}"${t.picture ? ` style="background-image:url('${t.picture}')"` : ''}>${t.picture ? '' : icon(t.icon)}${t.note ? `<b>${t.note}</b>` : ''}</i>${t.brief ? `<em>${t.brief}</em>` : ''}<span><b class="gold">${t.name}</b><br>${t.text}</span></div>`).join('');

export interface ComboView { element: Element; name: string; text: string; left: number; inHand: boolean }
export const reactionPanel = (mark: Element, combos: ComboView[]) => `<div class="head">${glyph(mark)}${ELEMENTS[mark]} + next card<small>◆ In hand</small></div>`
  + combos.map(c => `<div class="combo ${c.left ? '' : 'cool'} ${c.inHand ? 'live' : ''}">${glyph(c.element)}<strong>${ELEMENTS[c.element]}</strong><span>→</span><div class="effect"><b>${c.name}${c.left === 1 ? '' : c.left ? '<small>half</small>' : '<small>used up</small>'}</b>${c.left ? c.text : 'No bonus this turn'}</div><span class="held">${c.inHand ? '◆' : ''}</span></div>`).join('');

/** One diamond per action. Those beyond a usual turn are gold. */
export const actionDots = (left: number, each: number) => Array.from({ length: Math.max(left, each) }, (_, i) => `<i class="${i < left ? 'on' : ''} ${i >= each ? 'more' : ''}"></i>`).join('');
/** The hero's links, broken from the left. `hues` holds the element that broke each one, where it is known. `then` is how many a card would leave broken: those it breaks light up, those it spends fade. */
export const chainLinks = (broken: number, links: number, hues: Element[] = [], then = broken) => Array.from({ length: links }, (_, i) =>
  `<i class="${i < broken ? `broken${hues[i] === undefined ? '' : ` el-${ELEMENT_KEYS[hues[i]]}`}${i < then ? '' : ' spent'}` : i < then ? 'soon' : ''}"></i>`).join('');
export interface NoticeView { element: Element | null; text: string }
/** What is coming, above the End turn button. */
export const notices = (list: NoticeView[]) => list.map(n => `<div class="${n.element === null ? 'dim' : ''}">${n.element === null ? '' : glyph(n.element)}${n.text}</div>`).join('');
/** A pile of cards, face down, and how many are in it. */
export const pileFace = (n: number) => `<i></i><i></i><b>${n}</b>`;
