import { actName, relicIcon, type App, type View } from '../app.ts';
import { ELEMENT_KEYS, lookOf, SCENES } from '../art/settings.ts';
import { cardName, stats } from '../content/cards.ts';
import { ALL, ELEMENTS, pairKey, REACTIONS } from '../content/elements.ts';
import { ENEMIES, FIGHTS, traitText } from '../content/enemies.ts';
import { EVENTS } from '../content/events.ts';
import { HEROES } from '../content/heroes.ts';
import { TIDES } from '../content/tides.ts';
import { RELICS } from '../content/relics.ts';
import { burnDamage } from '../core/combat.ts';
import type { MapNode } from '../core/map.ts';
import { bestText, memory, type Meta } from '../core/meta.ts';
import * as R from '../core/run.ts';
import type { Element, EnemyDef } from '../core/types.ts';
import { sfx } from '../fx/sound.ts';
import type { Device } from '../input/input.ts';
import type { AssetId } from '../art/manifest.ts';
import { artOf, artUrl } from './assets.ts';
import { cardButton, cardShown, explain, upgradeText } from './card.ts';
import { foundText } from './collection.ts';
import { ending } from './progress.ts';
import { h } from './dom.ts';
import { glyph, icon } from './icons.ts';

/** The battle scene of the act you are in, for rewards and endings. */
const here = (run: R.Run) => SCENES.battles[run.act]!;

/** Base for every screen made of plain buttons. */
class Menu implements View {
  kind: string; el: HTMLElement; scene: string;
  back?: () => void;
  constructor(kind: string, scene: string, ...children: (Node | string | null)[]) {
    this.kind = kind; this.scene = scene;
    this.el = h(`div.screen.${kind}`, null, ...children);
  }
  help(d: Device) {
    return d === 'pad' ? 'D-pad  Move    A  Choose    Y  Reactions    Start  Menu' : d === 'key' ? 'Arrows  Move    Z  Choose    R  Reactions    Esc  Menu' : '';
  }
}

export class Title extends Menu {
  constructor(app: App) {
    const saved = app.savedRun(), button = (label: string, note: string, onclick: () => void, cls = '') => h(`button.choice${cls}`, { 'data-nav': '', onclick }, h('b', null, label), h('span', null, note));
    super('title', 'title',
      artUrl('ui/logo') ? h('h1.logo', null, h('img', { src: artUrl('ui/logo'), alt: 'Vesperfall' })) : h('h1', null, 'VESPERFALL'),
      h('div.choices', null,
        saved ? button('Continue', `Act ${saved.act + 1}, stop ${R.depth(saved)} · ${saved.hp} / ${saved.maxHp} HP`, () => app.go(saved), '.primary') : null,
        button('New run', app.meta.runs ? bestText(app.meta) : 'Choose a hero and begin', () => app.heroes(), saved ? '' : '.primary'),
        button('Lighthouse', app.meta.pearls ? `${pearls(app.meta.pearls)} to spend` : 'Spend pearls on permanent upgrades', () => app.lighthouse()),
        button('Practice duel', 'One fight against the Drowned Bride', () => app.startDuel()),
        button('Play a seed', 'Today’s run, or enter a seed', () => app.askSeed()),
        button('Collection', foundText(app), () => app.collection()),
        button('Reactions', 'How the six elements combine', () => app.showReactions()),
        button('Settings', 'Sound, motion, fullscreen', () => app.showMenu())));
  }
}

/** `before` is what the player had before this screen: a finished run pays into it. */
export function screenFor(app: App, run: R.Run, before: Meta): View {
  const s = run.screen;
  switch (s.k) {
    case 'map': return new MapView(app, run);
    case 'reward': return s.relics.length ? spoils(app, run, s) : reward(app, run, s);
    case 'shop': return shop(app, run, s);
    case 'rest': return restSite(app, run);
    case 'event': return event(app, run, s);
    case 'pick': return pick(app, run, s);
    case 'end': return run.mode === 'duel' ? end(app, run, s) : ending(app, run, s, before);
    case 'combat': throw new Error('Battles are created in app.ts');
  }
}

const relicChoice = (id: string, take: () => void) => h('button.relicCard', { 'data-nav': '', onclick: () => { sfx.keep(); take(); } }, relicIcon(id), h('b', null, RELICS[id]!.name), h('span', null, RELICS[id]!.text));

const spoils = (app: App, run: R.Run, { relics: ids, boss, cards, gold }: Extract<R.Screen, { k: 'reward' }>) => new Menu('spoils', here(run),
  h('h2', null, boss ? 'Boss defeated' : 'Relic found'), h('p', null, boss ? 'Choose a boss relic.' : 'Choose a relic.'),
  // After a fight the gold is counted beside the cards. A chest holds none.
  cards.length ? null : h('p.tally', { html: `<b class="gold">+${gold} gold</b>` }),
  h('div.relicRow', null, ...ids.map(id => relicChoice(id, () => app.go(R.takeRelic(run, id))))));

/** How many cards of each element the deck holds. */
const holding = (run: R.Run) => ALL.map(e => ({ e, n: run.deck.filter(c => !stats(c).inert && stats(c).element === e).length })).filter(x => x.n);
/** What a card would set off with the elements already in the deck, the most common three first. */
const reactsWith = (run: R.Run, e: Element) => h('div.with', { html: holding(run).filter(x => x.e !== e).sort((a, b) => b.n - a.n).slice(0, 3).map(x => `<span>${glyph(x.e)}${REACTIONS[pairKey(x.e, e)]!.name}</span>`).join('') });

function reward(app: App, run: R.Run, s: Extract<R.Screen, { k: 'reward' }>) {
  const owned = (id: string) => run.deck.filter(c => c.id === id).length;
  const met = (e: Element) => { const old = run.elements.slice(0, run.elements.indexOf(e)); return `${glyph(e)} New element: <b>${ELEMENTS[e]}</b> · ${old.map(o => `With ${ELEMENTS[o]}: ${REACTIONS[pairKey(o, e)]!.name}`).join(' · ')}`; };
  const swap = run.rerolls ? h('button.secondary', { 'data-nav': '', onclick: () => { sfx.pick(); app.go(R.reroll(run)); } }, `Redraw · ${run.rerolls} left`) : null;
  return new Menu('reward', here(run),
    h('h2', null, 'Choose a card'),
    h('p.tally', { html: `${s.gold ? `<b class="gold">+${s.gold} gold</b>` : ''}${s.healed ? `<b class="gold">+${s.healed} HP</b>` : ''}<span>Deck: ${run.deck.length} cards</span>${holding(run).map(x => `<span>${glyph(x.e)}${x.n}</span>`).join('')}` }),
    ...s.fresh.map(e => h('p.fresh', { html: met(e) })),
    h('div.cardRow', null, ...s.cards.map((c, i) => h('div', null, cardButton(c, () => { sfx.pick(); app.go(R.takeCard(run, c.uid)); }, { 'data-nav': '', 'data-first': i === 0 }),
      h('small', null, ...[stats(c).hero ? `${HEROES[stats(c).hero!]!.name} card` : '', stats(c).rarity === 'rare' ? 'Rare' : '', owned(c.id) ? `You have ${owned(c.id)}` : ''].filter(Boolean).map(t => h('span', null, t))),
      h('div.does', null, explain(c, burnDamage(run)).join(' ')), reactsWith(run, stats(c).element)))),
    h('div.buttons', null, swap, h('button.secondary', { 'data-nav': '', onclick: () => app.go(R.takeCard(run, null)) }, R.alms(run) ? `Skip · +${R.alms(run)} gold` : 'Skip')));
}

/** The goods stand on the left, so the merchant's boat stays in view. */
function shop(app: App, run: R.Run, s: Extract<R.Screen, { k: 'shop' }>) {
  const greeting = 'Choose something to buy.', detail = h('div.detail', { role: 'status' }, greeting);
  const cost = R.removePrice(run), can = R.canRemove(run) && cost <= run.gold;
  const tag = (price: number) => h(`small${price > run.gold ? '.warn' : ''}`, null, price ? `${price} gold` : 'Free');
  const buy = (price: number, take: () => R.Run) => { if (price > run.gold) { sfx.deny(); detail.textContent = `You need ${price - run.gold} more gold.`; return; } sfx.gold(); app.go(take()); };
  const view = new Menu('shop', 'shop', h('h2', null, 'The merchant'), detail,
    h('div.cardRow', null, ...s.cards.map(({ card, price }) => h(`div${price > run.gold ? '.dear' : ''}`, null,
      cardButton(card, () => buy(price, () => R.buyCard(run, card.uid)), { 'data-nav': '' }), tag(price), h('div.does', null, [stats(card).rarity === 'rare' ? 'Rare.' : '', ...explain(card, burnDamage(run))].filter(Boolean).join(' '))))),
    h('div.wares', null, ...s.relics.map(({ id, price }) => h('button.ware', { 'data-nav': '', disabled: price > run.gold, onclick: () => buy(price, () => R.buyRelic(run, id)) },
      relicIcon(id), h('b', null, RELICS[id]!.name), tag(price), h('span', null, RELICS[id]!.text)))),
    h('div.buttons', null,
      h('button.secondary', { 'data-nav': '', disabled: !can, onclick: () => app.go(R.buyRemoval(run)) }, s.removed ? 'Card removed' : 'Remove a card', s.removed ? null : tag(cost)),
      h('button.secondary.leave', { 'data-nav': '', 'data-first': '', onclick: () => app.go(R.leaveShop(run)) }, 'Leave')));
  view.back = () => app.go(R.leaveShop(run));
  return view;
}

const pearls = (n: number) => `${n} ${n === 1 ? 'pearl' : 'pearls'}`;
function restSite(app: App, run: R.Run) {
  const heal = R.restHeal(run), can = R.pickable(run, 'upgrade').length;
  const option = (label: string, note: string, disabled: boolean, onclick: () => void) => h('button.choice', { 'data-nav': '', disabled, onclick }, h('b', null, label), h('span', null, note));
  return new Menu('rest', 'rest',
    h('h2', null, 'Rest site'), h('p.story', null, memory(app.meta, run)), h('p', null, 'Choose one.'),
    h('div.choices', null,
      option('Rest', heal ? `Heal ${heal} HP (${run.hp} → ${run.hp + heal})` : run.hp < run.maxHp ? 'The Hollow Idol stops you from healing here' : 'Already at full HP', false, () => { sfx.mend(); app.go(R.rest(run, 'heal')); }),
      option('Train', can ? 'Upgrade a card' : 'Every card is already upgraded', !can, () => app.go(R.rest(run, 'upgrade'))),
      // Only worth showing when both would do something.
      heal && can ? option('Do both', `Costs ${R.STAY} gold${run.gold < R.STAY ? ` (you have ${run.gold})` : ''}`, run.gold < R.STAY, () => { sfx.gold(); sfx.mend(); app.go(R.rest(run, 'both')); }) : null));
}

function event(app: App, run: R.Run, s: Extract<R.Screen, { k: 'event' }>) {
  const e = EVENTS[s.id]!, done = s.done === null ? null : e.choices[s.done]!;
  // A card you were given shows itself: a name alone says nothing.
  const card = s.gained && !RELICS[s.gained] ? { id: s.gained, up: false } : null;
  const gained = card ? `You gain ${cardName(card)}. ${explain(card, burnDamage(run)).join(' ')}` : s.gained ? `You gain ${RELICS[s.gained]!.name}: ${RELICS[s.gained]!.text}` : '';
  const art = artUrl(`events/${s.id}`);
  return new Menu('event', 'event', art ? h('div.painting', null, h('img', { src: art, alt: '' })) : null, h('h2', null, e.name),
    h('p', null, done ? done.result : e.text), card ? h('div.gift', null, cardShown(card)) : null, gained ? h('p.gold', null, gained) : null,
    h('div.choices', null, ...(done
      ? [h('button.choice.primary', { 'data-nav': '', onclick: () => app.go(R.leaveEvent(run)) }, h('b', null, 'Continue'))]
      : e.choices.map((c, i) => { const no = R.blocked(run, c); return h('button.choice', { 'data-nav': '', disabled: !!no, onclick: () => { sfx.pick(); app.go(R.chooseEvent(run, i)); } }, h('b', null, c.label), h('span', null, no ?? (c.fight ? `${c.fight === 'elite' ? 'Elite:' : 'Fight'} ${R.lurking(run, c.fight).map(f => `${f.name}, ${f.hp} HP`).join(' and ')}. ${c.detail}` : c.detail))); }))));
}

function pick(app: App, run: R.Run, s: Extract<R.Screen, { k: 'pick' }>) {
  const title = { upgrade: 'Upgrade a card', remove: 'Remove a card', transform: 'Swap a card', copy: 'Copy a card' }[s.mode], scene = (k: string) => (k === 'event' ? 'event' : k === 'shop' ? 'shop' : 'rest');
  // Some events let you pick more than one card, one after another.
  let last: R.Screen = s, left = 0;
  while (last.k === 'pick') { last = last.then; left++; }
  const detail = h('div.detail'), cards = [...R.pickable(run, s.mode)].sort((a, b) => stats(a).element - stats(b).element || a.id.localeCompare(b.id));
  const tell = (c: R.Run['deck'][number]) => { detail.textContent = s.mode === 'upgrade' ? `${stats(c).name}: ${upgradeText(c)}` : stats(c).inert ? `${cardName(c)}: a useless card` : `${cardName(c)} · ${ELEMENTS[stats(c).element]}`; };
  const act = (c: R.Run['deck'][number]) => { if (s.mode === 'upgrade') sfx.upgrade(); else sfx.keep(); app.go(R.pickCard(run, c.uid)); };
  const arrow = h('div.arrow', { html: '<svg viewBox="0 0 60 24" aria-hidden="true"><path d="M2 12H52M42 3L54 12L42 21"/></svg>' });
  const ask = (c: R.Run['deck'][number]) => {
    const name = cardName(c), n = run.deck.filter(x => x.id === c.id).length + 1;
    if (s.mode === 'upgrade') app.compare(`Upgrade ${name}?`, upgradeText(c), [cardShown(c), arrow, cardShown({ ...c, up: true })], 'Upgrade', () => act(c));
    else if (s.mode === 'copy') app.compare(`Copy ${name}?`, `You will have ${n} in your deck.`, [cardShown(c), arrow, cardShown(c), cardShown(c)], 'Copy', () => act(c));
    else app.confirm(s.mode === 'remove' ? `Remove ${name}?` : `Swap ${name}?`, s.mode === 'remove' ? 'You lose this card for the rest of the run.' : 'You get a random rare card instead.', s.mode === 'remove' ? 'Remove' : 'Swap', () => act(c));
  };
  const view = new Menu('pick', scene(last.k), h('h2', null, title + (s.price ? ` · ${s.price} gold` : left > 1 ? ` · ${left} to choose` : '')), detail,
    h(`div.grid${cards.length > 12 ? '.many' : ''}`, null, ...cards.map(c => cardButton(c, () => ask(c), { 'data-nav': '', onpointerenter: () => tell(c), onnav: () => tell(c) }))),
    s.back ? h('button.secondary', { 'data-nav': '', onclick: () => app.go(R.cancelPick(run)) }, 'Back') : null);
  if (s.back) view.back = () => app.go(R.cancelPick(run));
  return view;
}

/** The end of the practice duel. A real run ends in progress.ts. */
function end(app: App, run: R.Run, { won }: Extract<R.Screen, { k: 'end' }>) {
  const t = run.tally, rows: [string, string][] = [['Turns', String(t.turns)], ['Damage dealt', String(t.damage)], ['Biggest hit', String(t.best)], ['Reactions', String(t.reactions)]];
  return new Menu('end', here(run), h('h1', null, won ? 'The tide recedes' : 'Lost to the tide'), h('p', null, won ? `You beat the Bride with ${run.hp} HP left.` : 'Tip: play Water, then Ice, to freeze the Bride before a big attack.'),
    h('div.sheets', null, h('div.sheet', null, h('h3', null, 'This duel'), h('dl', null, ...rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])))),
    h('div.choices.row', null, h('button.choice.primary', { 'data-nav': '', onclick: () => app.startDuel() }, h('b', null, 'Fight again')), h('button.choice', { 'data-nav': '', onclick: () => app.title() }, h('b', null, 'Title'))));
}

/** An enemy's face for a round frame, cut from its figure around the head point in fighters.json. `share` is how much of the frame's width it gets, `tall` the height of the figure in % of the frame. Null while there is no art. */
export function portrait(art: string, share = 1, tall = 220) {
  const from = artOf(art), url = artUrl(`fighters/${from}/idle` as AssetId), { anchor, points: { head }, sheets } = lookOf(from);
  if (!url || sheets.idle) return null;
  // The face sits a little below the middle, which leaves room for a hat or a crown. Without one it moves up, so no more than a tenth stays empty.
  const above = anchor.y * (1 - head.y), y = above - Math.min(24.2, above * tall - 40) / tall;
  const img = h<HTMLImageElement>('img', { src: url, alt: '', class: from === art ? '' : 'borrowed', style: `height:${tall}%;top:${50 - y * tall}%`,
    onload: () => { img.style.left = `${50 - (anchor.x * (img.naturalWidth / img.naturalHeight) - head.x * anchor.y) * tall / share}%`; } });
  return img;
}

/** Each node's name, and the act's tide where it stands. */
const hint = 'Choose your next stop', NODE_NAME: Record<string, string> = { fight: 'Fight', elite: 'Elite · Gives a relic', rest: 'Rest', event: 'Event', shop: 'Merchant', chest: 'Chest · Holds a relic', boss: 'Boss' };
class MapView extends Menu {
  constructor(app: App, run: R.Run) {
    // Runs left to right, so the whole act fits on one screen. The offsets keep it from looking like a grid.
    const last = run.map.length - 1, x = (n: MapNode) => (n.row === last ? 92.6 : 4.8 + n.row * 77.6 / (last - 1) + ((n.col * 37 + n.row * 53) % 9 - 4) * 0.13);
    const y = (n: MapNode) => (n.row === last ? 31 : 13.9 + n.col * 8.7 + ((n.col * 29 + n.row * 71) % 13 - 6) * 0.16);
    const open = R.reachable(run), visited = (n: MapNode) => run.path.some(p => p.row === n.row && p.col === n.col);
    // What can still be reached from here. The rest fades, and its paths go.
    const live = new Set(open);
    for (const row of run.map) for (const n of row) if (live.has(n)) for (const c of n.next) live.add(run.map[n.row + 1]!.find(m => m.col === c)!);
    const boss = ENEMIES[run.bosses[run.act]!]!, face = portrait(boss.art), ahead = R.waiting(run), label = h('div.detail'), steps: string[] = [], tide = TIDES[run.act], box = h('div.tide', { hidden: true }), who = (n: MapNode) => (n.type === 'boss' ? undefined : FIGHTS[ahead.find(w => w.node === n)?.fight ?? '']);
    // Two enemies share the frame.
    const frame = (foes: EnemyDef[]) => { const faces = foes.map(d => portrait(d.art, 1 / foes.length, 290)); return faces.length && faces.every(f => f) ? h('u', null, ...faces.map(f => h('s', null, f))) : null; };
    // With the Spyglass, pointing at a stop also shows who waits after it.
    const stops = new Map<MapNode, HTMLElement>(), scope = new Map(run.perks.spyglass ? open.map(n => [n, R.beyond(run, n)] as const) : []);
    const peek = (at: MapNode | null) => {
      for (const b of stops.values()) if (b.classList.contains('peek')) { b.classList.remove('peek', 'met'); b.querySelectorAll('u, em').forEach(x => x.remove()); }
      for (const { node, fight } of (at && scope.get(at)) ?? []) { const b = stops.get(node)!, f = FIGHTS[fight]!, face = node.type === 'boss' ? null : frame(f.enemies.map(id => ENEMIES[id]!)); if (face) { b.classList.add('peek', 'met'); b.append(face, h('em', null, f.name)); } }
    };
    const name = (n: MapNode) => (n.type === 'boss' ? `Boss · ${boss.name}` : (who(n)?.name ?? NODE_NAME[n.type]!) + (who(n) && n.type === 'elite' ? ' · Elite, gives a relic' : '') + (n.tide && tide ? ` · ${tide.name}` : ''));
    for (const n of run.map.flat()) for (const c of n.next) {
      const to = run.map[n.row + 1]!.find(m => m.col === c)!, i = run.path.findIndex(p => p.row === n.row && p.col === n.col);
      const walked = i >= 0 && run.path[i + 1]?.col === c, next = i >= 0 && i === run.path.length - 1;
      if (!walked && !next && !live.has(n)) continue;
      steps.push(`<path class="${walked ? 'walked' : next ? 'next' : ''}" d="M${x(n)} ${y(n)}L${x(to)} ${y(to)}"/>`);
    }
    super('map', 'map', h('h2', null, actName(run.act)),
      h('div.paths', { html: `<svg viewBox="0 0 100 62.5">${steps.join('')}</svg>` }),
      ...run.map.flat().map(n => {
        // At the next stops you can see who is waiting.
        const foes = (who(n)?.enemies ?? []).map(id => ENEMIES[id]!), seen = frame(foes);
        const rules = new Map(foes.flatMap(d => d.traits.map(t => [t.name, traitText(t, d.kind)] as const)));
        const can = open.includes(n), painted = n.type === 'boss' && face, tell = () => {
          const flood = n.tide && tide ? tide : null;
          // The box already names the stop, so the corner only does when there is none.
          box.hidden = !flood && !rules.size; label.textContent = box.hidden ? name(n) : '';
          if (can) peek(n);
          if (box.hidden) return;
          box.classList.toggle('who', !!rules.size);
          box.innerHTML = `<b>${name(n)}</b>${[...rules].map(([t, x]) => `<p><strong>${t}</strong> ${x}</p>`).join('')}${flood ? `<p>${rules.size ? `<strong>${flood.name}</strong> ` : ''}${flood.text}</p>` : ''}`;
          // Beside the stop, on whichever side has room, and past whoever the Spyglass shows.
          const low = y(n) > 34, far = scope.get(n) ?? [], side = far.length && x(n) <= 55 ? Math.max(...far.map(w => x(w.node))) - x(n) + 5.8 : foes.length ? 4.4 : 3.4;
          box.style.cssText = `${low ? `bottom:${62.5 - y(n) - 3}cqw` : `top:${Math.max(9, y(n) - 4)}cqw`};${x(n) > 55 ? `right:${100 - x(n) + side}cqw` : `left:${x(n) + side}cqw`}`;
        };
        const stop = h(`button.node.${n.type}${painted ? '.painted' : ''}${n.tide && tide ? `.tidal.el-${ELEMENT_KEYS[tide.mark]}` : ''}${can ? '.open' : ''}${seen ? '.met' : ''}${visited(n) ? '.visited' : live.has(n) ? '' : '.gone'}`, {
          style: `left:${x(n)}cqw;top:${y(n)}cqw;--room:${x(n) - 0.8}cqw`, disabled: !can, 'data-nav': can, 'data-first': can && n === open[0], 'aria-label': name(n), title: n.tide || foes.length ? null : name(n),
          html: painted ? '' : (seen ? '' : icon(`map-${n.type}`)) + (n.tide && tide ? `<i>${glyph(tide.mark)}</i>` : ''), onpointerenter: tell, onnav: tell, onpointerleave: () => { box.hidden = true; label.textContent = hint; peek(null); },
          onclick: () => { sfx.step(); app.go(R.travel(run, n.row, n.col)); },
        }, painted || seen, foes.length ? h('em', null, who(n)!.name) : null);
        stops.set(n, stop);
        return stop;
      }),
      h('div.bossName', null, h('b', null, boss.name), 'Boss'),
      h('div.legend', { html: ['fight', 'elite', 'event', 'shop', 'chest', 'rest'].map(t => `<span>${icon(`map-${t}`)}${NODE_NAME[t]!.split(' ·')[0]}</span>`).join('') + (tide ? `<span class="flood el-${ELEMENT_KEYS[tide.mark]}">${glyph(tide.mark)}${tide.name}: ${tide.short}</span>` : '') }),
      box, label);
    label.textContent = hint;
  }
}
