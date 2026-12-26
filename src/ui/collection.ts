// The Collection: every enemy, card and reaction, filled in as the player meets them. Opened from the title.
import type { App, View } from '../app.ts';
import { CARD_LIST, cardName, CARDS } from '../content/cards.ts';
import { ELEMENTS, REACTIONS } from '../content/elements.ts';
import { ENEMIES, traitText } from '../content/enemies.ts';
import { FIRST_HERO, HEROES } from '../content/heroes.ts';
import { TRACK } from '../content/unlocks.ts';
import { bar } from '../core/meta.ts';
import { opens } from '../core/run.ts';
import type { Element, EnemyDef } from '../core/types.ts';
import { sfx } from '../fx/sound.ts';
import { artOf, artUrl } from './assets.ts';
import type { AssetId } from '../art/manifest.ts';
import { actions, cardShown, explain, upgradeText } from './card.ts';
import { h } from './dom.ts';
import { glyph } from './icons.ts';

type Tab = 'enemies' | 'cards' | 'reactions';
interface Entry { id: string; known: boolean; /** Why it cannot be found yet. */ shut?: string; face: () => (Node | string)[]; about: () => (Node | string)[] }

const KIND: Record<string, string> = { normal: 'Enemy', minor: 'Fights in pairs', elite: 'Elite', boss: 'Boss' }, ACT = ['Act one', 'Act two', 'Act three'];
const FOES = Object.values(ENEMIES).filter(e => e.kind !== 'duel' && !e.form);
const POOL = CARD_LIST.filter(c => c.rarity !== 'junk').sort((a, b) => a.element - b.element || a.name.localeCompare(b.name));
const text = (html: string, tag = 'p') => h(tag, { html });
const traits = (e: EnemyDef) => e.traits.flatMap(t => [text(`<b class="gold">${t.name}</b> ${traitText(t, e.kind)}`), ...(t.t === 'second' ? ENEMIES[t.becomes]!.traits.map(x => text(`<b class="gold">After that: ${x.name}</b> ${traitText(x, e.kind)}`)) : [])]);
/** Enemies without a picture of their own yet show the dark shade they fight as. */
const figure = (e: EnemyDef) => { const from = artOf(e.art); return h('img', { src: artUrl(`fighters/${from}/idle` as AssetId) ?? '', alt: '', loading: 'lazy', class: from === e.art ? '' : 'borrowed' }); };
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

function entries(app: App, tab: Tab): Entry[] {
  const { seen } = app.meta;
  if (tab === 'enemies') return FOES.map(e => {
    const beaten = seen.enemies[e.id];
    return { id: e.id, known: beaten !== undefined, face: () => [figure(e), h('span', null, e.name)],
      about: () => [figure(e), h('h3', null, e.name), text(`${ACT[e.act!]} · ${KIND[e.kind]} · ${beaten ? `Beaten ${times(beaten)}` : 'Not beaten yet'}`, 'small'), ...(e.was ? [text(e.was)] : []), ...(e.lines ? [text(`“${e.lines.open}”`, 'i')] : []), ...traits(e)] };
  });
  if (tab === 'cards') return POOL.map(c => {
    const card = { id: c.id, up: false };
    const at = TRACK.findIndex((_, i) => opens(i, c.hero ?? FIRST_HERO).cards.includes(c.id));
    return { id: c.id, known: seen.cards.includes(c.id), ...(at >= bar(app.meta.earned).level ? { shut: `Level ${at + 1} of the pearl bar opens this card` } : {}), face: () => [cardShown(card)],
      about: () => [h('div.pair', null, cardShown(card), cardShown({ ...card, up: true })), h('h3', null, cardName(card)),
        text([ELEMENTS[c.element], c.rarity === 'rare' ? 'Rare' : c.rarity === 'starter' ? 'Starting card' : 'Common', actions(CARDS[c.id]!.cost ?? 1), c.hero ? `The ${HEROES[c.hero]!.name}'s own` : ''].filter(Boolean).join(' · '), 'small'),
        ...explain(card).map(t => text(t)), text(`<b class="gold">Upgraded</b> ${upgradeText(card)}`)] };
  });
  return Object.entries(REACTIONS).map(([k, r]) => {
    const [a, b] = [Number(k[0]) as Element, Number(k[1]) as Element], used = seen.reactions[k] ?? 0, pair = () => h('i', { html: glyph(a) + glyph(b) });
    return { id: k, known: used > 0, face: () => [pair(), h('span', null, r.name)], about: () => [pair(), h('h3', null, r.name), text(`${ELEMENTS[a]} and ${ELEMENTS[b]} · Used ${times(used)}`, 'small'), text(r.text), text(`<b class="gold">Again in the same turn</b> ${r.weak}`)] };
  });
}
const HIDDEN: Record<Tab, string> = { enemies: 'Not met yet', cards: 'Not seen yet', reactions: 'Not used yet' }, NAMES: Record<Tab, string> = { enemies: 'Enemies', cards: 'Cards', reactions: 'Reactions' };
/** "12 of 129 found", for the title. */
export const foundText = (app: App) => { const all = (['enemies', 'cards', 'reactions'] as Tab[]).flatMap(t => entries(app, t)), n = all.filter(e => e.known).length; return n ? `${n} of ${all.length} found` : 'Enemies, cards and reactions you have met'; };

export function collection(app: App, tab: Tab = 'enemies'): View {
  const list = entries(app, tab), side = h('div.side'), grid = h(`div.found.${tab}`);
  const show = (e: Entry) => { side.replaceChildren(...(e.known ? e.about() : [text('?', 'b'), text(e.shut ?? HIDDEN[tab])])); grid.querySelector('.on')?.classList.remove('on'); grid.children[list.indexOf(e)]?.classList.add('on'); };
  grid.append(...list.map((e, i) => h(`button.entry${e.known ? '' : '.unknown'}`, { 'data-nav': '', 'data-first': i === 0, 'aria-label': e.known ? null : HIDDEN[tab], onpointerenter: () => show(e), onnav: () => show(e), onclick: () => show(e) }, ...(e.known ? e.face() : [h('b', null, '?'), h('span', null, HIDDEN[tab])]))));
  show(list.find(e => e.known) ?? list[0]!);
  const el = h('div.screen.collection', null,
    h('div.head', null, h('h2', null, 'Collection'), h('div.tabs', null, ...(Object.keys(NAMES) as Tab[]).map(t => { const all = entries(app, t); return h(`button${t === tab ? '.on' : ''}`, { 'data-nav': '', onclick: () => { sfx.pick(); app.collection(t); } }, NAMES[t], h('small', null, `${all.filter(e => e.known).length} / ${all.length}`)); }))),
    h('div.body', null, grid, side),
    h('div.buttons', null, h('button.secondary', { 'data-nav': '', onclick: () => app.title() }, 'Back')));
  return { kind: 'collection', scene: 'title', el, back: () => app.title(), help: d => (d === 'pad' ? 'D-pad  Move    A  Choose    B  Back' : d === 'key' ? 'Arrows  Move    Z  Choose    X  Back' : '') };
}
