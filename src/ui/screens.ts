import { actName, relicIcon, type App, type View } from '../app.ts';
import { ELEMENT_KEYS, lookOf, SCENES } from '../art/settings.ts';
import { cardName, stats } from '../content/cards.ts';
import { ALL, ELEMENTS, pairKey, REACTIONS } from '../content/elements.ts';
import { ENEMIES, FIGHTS, traitText } from '../content/enemies.ts';
import { EVENTS } from '../content/events.ts';
import { HEROES } from '../content/heroes.ts';
import { TIDES } from '../content/tides.ts';
import { UPGRADES } from '../content/lighthouse.ts';
import { RELICS } from '../content/relics.ts';
import { burnDamage } from '../core/combat.ts';
import { nodeAt, ROWS, type MapNode } from '../core/map.ts';
import { bestText, nextLevel, opened } from '../core/meta.ts';
import * as R from '../core/run.ts';
import type { Element } from '../core/types.ts';
import { sfx } from '../fx/sound.ts';
import type { Device } from '../input/input.ts';
import type { AssetId } from '../art/manifest.ts';
import { artOf, artUrl } from './assets.ts';
import { cardButton, cardShown, explain, upgradeText } from './card.ts';
import { foundText } from './collection.ts';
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
        button('New run', app.meta.runs ? bestText(app.meta) : 'Three acts, to the Ash Heron', () => saved ? app.confirm('Start over?', 'Your run in progress ends here. You keep the pearls it has earned.', 'New run', () => app.startRun()) : app.startRun(), saved ? '' : '.primary'),
        button('Lighthouse', app.meta.pearls ? `${app.meta.pearls} pearls to spend` : 'Permanent upgrades, bought with pearls', () => app.lighthouse()),
        button('Practice duel', 'The Exile against the Drowned Bride', () => app.startDuel()),
        button('Play a seed', 'Today’s run, or one someone shared', () => app.askSeed()),
        button('Collection', foundText(app), () => app.collection()),
        button('Reactions', 'How the six elements combine', () => app.showReactions()),
        button('Settings', 'Sound, motion, fullscreen', () => app.showMenu())));
  }
}

/** `first` says whether this is the player's first run ever. */
export function screenFor(app: App, run: R.Run, first = false): View {
  const s = run.screen;
  switch (s.k) {
    case 'keepsake': return keepsake(app, run, s.relics);
    case 'map': return new MapView(app, run);
    case 'reward': return s.relics.length ? spoils(app, run, s.relics, s.boss) : reward(app, run, s);
    case 'shop': return shop(app, run, s);
    case 'rest': return restSite(app, run);
    case 'event': return event(app, run, s);
    case 'pick': return pick(app, run, s);
    case 'end': return end(app, run, s, first);
    case 'combat': throw new Error('Battles are created in app.ts');
  }
}

const relicChoice = (id: string, take: () => void) => h('button.relicCard', { 'data-nav': '', onclick: () => { sfx.keep(); take(); } }, relicIcon(id), h('b', null, RELICS[id]!.name), h('span', null, RELICS[id]!.text));

const keepsake = (app: App, run: R.Run, ids: string[]) => new Menu('keepsake', 'event',
  h('p.story', null, HEROES[run.hero]!.story),
  h('h2', null, 'What did you carry out of the sea?'), h('p', null, 'Choose one relic. It stays with you for the whole run.'),
  h('div.relicRow', null, ...ids.map(id => relicChoice(id, () => app.go(R.chooseKeepsake(run, id))))));

const spoils = (app: App, run: R.Run, ids: string[], boss: boolean) => new Menu('keepsake', here(run),
  h('h2', null, boss ? 'The way up is open' : 'It guarded something'), h('p', null, boss ? 'Choose one. Each will change how you fight from here on.' : 'Choose one relic.'),
  h('div.relicRow', null, ...ids.map(id => relicChoice(id, () => app.go(R.takeRelic(run, id))))));

/** How many cards of each element the deck holds. */
const holding = (run: R.Run) => ALL.map(e => ({ e, n: run.deck.filter(c => !stats(c).inert && stats(c).element === e).length })).filter(x => x.n);
/** What a card would set off with the elements already in the deck, the most common three first. */
const reactsWith = (run: R.Run, e: Element) => h('div.with', { html: holding(run).filter(x => x.e !== e).sort((a, b) => b.n - a.n).slice(0, 3).map(x => `<span>${glyph(x.e)}${REACTIONS[pairKey(x.e, e)]!.name}</span>`).join('') });

function reward(app: App, run: R.Run, s: Extract<R.Screen, { k: 'reward' }>) {
  const owned = (id: string) => run.deck.filter(c => c.id === id).length;
  const met = (e: Element) => { const old = run.elements.slice(0, run.elements.indexOf(e)); return `${glyph(e)} <b>${ELEMENTS[e]}</b> joins this run. ${old.map(o => `${ELEMENTS[o]}: ${REACTIONS[pairKey(o, e)]!.name}`).join(' · ')}`; };
  const swap = run.rerolls ? h('button.secondary', { 'data-nav': '', onclick: () => { sfx.pick(); app.go(R.reroll(run)); } }, `Redraw · ${run.rerolls} left`) : null;
  return new Menu('reward', here(run),
    h('h2', null, 'Choose a card'),
    h('p.tally', { html: `${s.gold ? `<b class="gold">+${s.gold} gold</b>` : ''}${s.healed ? `<b class="gold">Drowned Rosary heals ${s.healed}</b>` : ''}<span>Your deck of ${run.deck.length}</span>${holding(run).map(x => `<span>${glyph(x.e)}${x.n}</span>`).join('')}` }),
    ...s.fresh.map(e => h('p.fresh', { html: met(e) })),
    h('div.cardRow', null, ...s.cards.map((c, i) => h('div', null, cardButton(c, () => { sfx.pick(); app.go(R.takeCard(run, c.uid)); }, { 'data-nav': '', 'data-first': i === 0 }),
      h('small', null, ...[stats(c).hero ? `The ${HEROES[stats(c).hero!]!.name}'s own` : '', stats(c).rarity === 'rare' ? 'Rare' : '', owned(c.id) ? `You have ${owned(c.id)}` : ''].filter(Boolean).map(t => h('span', null, t))),
      h('div.does', null, explain(c, burnDamage(run)).join(' ')), reactsWith(run, stats(c).element)))),
    h('div.buttons', null, swap, h('button.secondary', { 'data-nav': '', onclick: () => app.go(R.takeCard(run, null)) }, 'Take nothing')));
}

/** The goods stand on the left, so the merchant's boat stays in view. */
function shop(app: App, run: R.Run, s: Extract<R.Screen, { k: 'shop' }>) {
  const greeting = 'Everything has a price. Most of it is fair.', detail = h('div.detail', { role: 'status' }, greeting);
  const cost = R.removePrice(run), can = R.canRemove(run) && cost <= run.gold;
  const tag = (price: number) => h(`small${price > run.gold ? '.warn' : ''}`, null, `${price} gold`);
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

/** Permanent upgrades, between runs. */
export function lighthouse(app: App, at?: string): View {
  const m = app.meta;
  const view = new Menu('lighthouse', 'lighthouse', h('h2', null, 'The Lighthouse'),
    h('p', null, h('b.gold', null, `${m.pearls} pearls.`), ' Every run brings some back, win or lose. What you buy here is yours for good, starting with your next run.'),
    h('div.upgrades', null, ...UPGRADES.map(u => {
      const have = m.levels[u.id] ?? 0, next = nextLevel(m, u.id), poor = !!next && next.cost > m.pearls;
      return h(`button.upgrade${next ? '' : '.full'}${poor ? '.poor' : ''}`, { 'data-nav': '', 'data-first': u.id === at, onclick: () => { if (!next || poor) return void sfx.deny(); sfx.upgrade(); app.upgrade(u.id); } },
        h('b', null, u.name, h('i', null, '●'.repeat(have) + '○'.repeat(u.levels.length - have))),
        h('span', null, next ? next.text : u.levels.length > 1 && !['folio', 'reliquary'].includes(u.id) ? u.levels.at(-1)!.text : 'Complete'),
        h(`small${poor ? '.warn' : ''}`, null, next ? `${next.cost} pearls` : 'Complete'));
    })),
    h('div.buttons', null, h('button.secondary', { 'data-nav': '', onclick: () => app.title() }, 'Back')));
  view.back = () => app.title();
  return view;
}

function restSite(app: App, run: R.Run) {
  const heal = R.restHeal(run), can = R.pickable(run, 'upgrade').length;
  // They go on from run to run, about two rests in each.
  const { memories } = HEROES[run.hero]!, rested = run.path.filter(p => nodeAt(run.map, p.row, p.col)?.type === 'rest').length, memory = memories[((app.meta.played[run.hero] ?? 0) * 2 + run.act * 2 + rested - 1) % memories.length]!;
  const option = (label: string, note: string, disabled: boolean, onclick: () => void) => h('button.choice', { 'data-nav': '', disabled, onclick }, h('b', null, label), h('span', null, note));
  return new Menu('rest', 'rest',
    h('h2', null, 'A dry stair, a little fire'), h('p.story', null, memory), h('p', null, 'There is time for one thing before the tide turns.'),
    h('div.choices', null,
      option('Rest', heal ? `Heal ${heal} HP (${run.hp} → ${run.hp + heal})` : run.hp < run.maxHp ? 'The Hollow Idol lets nothing heal here' : 'You are already at full health', false, () => { sfx.mend(); app.go(R.rest(run, 'heal')); }),
      option('Practise', can ? 'Upgrade a card for the rest of the run' : 'Every card is already upgraded', !can, () => app.go(R.rest(run, 'upgrade'))),
      // Only worth showing when both would do something.
      heal && can ? option('Pay the sea to wait', run.gold < R.STAY ? `Rest and practise for ${R.STAY} gold. You have ${run.gold}` : `${R.STAY} gold · Rest and practise`, run.gold < R.STAY, () => { sfx.gold(); sfx.mend(); app.go(R.rest(run, 'both')); }) : null));
}

function event(app: App, run: R.Run, s: Extract<R.Screen, { k: 'event' }>) {
  const e = EVENTS[s.id]!, done = s.done === null ? null : e.choices[s.done]!;
  // A card you were given shows itself: a name alone says nothing.
  const card = s.gained && !RELICS[s.gained] ? { id: s.gained, up: false } : null;
  const gained = card ? `You gain ${cardName(card)}. ${explain(card, burnDamage(run)).join(' ')}` : s.gained ? `You gain ${RELICS[s.gained]!.name}: ${RELICS[s.gained]!.text}` : '';
  return new Menu('event', 'event', h('h2', null, e.name),
    h('p', null, done ? done.result : e.text), card ? h('div.gift', null, cardShown(card)) : null, gained ? h('p.gold', null, gained) : null,
    h('div.choices', null, ...(done
      ? [h('button.choice.primary', { 'data-nav': '', onclick: () => app.go(R.leaveEvent(run)) }, h('b', null, 'Continue'))]
      : e.choices.map((c, i) => { const no = R.blocked(run, c); return h('button.choice', { 'data-nav': '', disabled: !!no, onclick: () => { sfx.pick(); app.go(R.chooseEvent(run, i)); } }, h('b', null, c.label), h('span', null, no ?? (c.fight ? `${c.fight === 'elite' ? 'Elite:' : 'Fight'} ${R.lurking(run, c.fight).map(f => `${f.name}, ${f.hp} HP`).join(' and ')}. ${c.detail}` : c.detail))); }))));
}

function pick(app: App, run: R.Run, s: Extract<R.Screen, { k: 'pick' }>) {
  const title = { upgrade: 'Upgrade a card', remove: 'Remove a card', transform: 'Trade a card away', copy: 'Copy a card' }[s.mode], scene = (k: string) => (k === 'event' ? 'event' : k === 'shop' ? 'shop' : 'rest');
  // Some events let you pick more than one card, one after another.
  let last: R.Screen = s, left = 0;
  while (last.k === 'pick') { last = last.then; left++; }
  const detail = h('div.detail'), cards = [...R.pickable(run, s.mode)].sort((a, b) => stats(a).element - stats(b).element || a.id.localeCompare(b.id));
  const tell = (c: R.Run['deck'][number]) => { detail.textContent = s.mode === 'upgrade' ? `${stats(c).name}: ${upgradeText(c)}` : stats(c).inert ? `${cardName(c)} does nothing but take up room` : `${cardName(c)} · ${ELEMENTS[stats(c).element]}`; };
  const act = (c: R.Run['deck'][number]) => { if (s.mode === 'upgrade') sfx.upgrade(); else sfx.keep(); app.go(R.pickCard(run, c.uid)); };
  const arrow = h('div.arrow', { html: '<svg viewBox="0 0 60 24" aria-hidden="true"><path d="M2 12H52M42 3L54 12L42 21"/></svg>' });
  const ask = (c: R.Run['deck'][number]) => {
    const name = cardName(c), n = run.deck.filter(x => x.id === c.id).length + 1;
    if (s.mode === 'upgrade') app.compare(`Upgrade ${name}?`, upgradeText(c), [cardShown(c), arrow, cardShown({ ...c, up: true })], 'Upgrade', () => act(c));
    else if (s.mode === 'copy') app.compare(`Copy ${name}?`, `Your deck will hold ${n} of them.`, [cardShown(c), arrow, cardShown(c), cardShown(c)], 'Copy', () => act(c));
    else app.confirm(`${title}?`, `${name} leaves your deck for good.`, s.mode === 'remove' ? 'Remove it' : 'Trade it', () => act(c));
  };
  const view = new Menu('pick', scene(last.k), h('h2', null, title + (s.price ? ` · ${s.price} gold` : left > 1 ? ` · ${left} to choose` : '')), detail,
    h(`div.grid${cards.length > 12 ? '.many' : ''}`, null, ...cards.map(c => cardButton(c, () => ask(c), { 'data-nav': '', onpointerenter: () => tell(c), onnav: () => tell(c) }))),
    s.back ? h('button.secondary', { 'data-nav': '', onclick: () => app.go(R.cancelPick(run)) }, 'Back') : null);
  if (s.back) view.back = () => app.go(R.cancelPick(run));
  return view;
}

function end(app: App, run: R.Run, { won, by }: Extract<R.Screen, { k: 'end' }>, first: boolean) {
  const t = run.tally, duel = run.mode === 'duel', again = () => (duel ? app.startDuel() : app.startRun());
  const rows: [string, string][] = [['Turns', String(t.turns)], ['Damage dealt', String(t.damage)], ['Biggest hit', String(t.best)], ['Mixed reactions', String(t.reactions)]];
  if (!duel) rows.unshift(['Fights won', String(t.fights)]);
  const earned = duel ? [] : R.pearls(run, first), total = earned.reduce((n, x) => n + x.amount, 0), unlocked = duel ? [] : opened(app.meta, run), pearls = (n: number) => `${n} ${n === 1 ? 'pearl' : 'pearls'}`;
  const sheet = (title: string, list: [string, string][], ...more: (Node | null)[]) => h('div.sheet', null, h('h3', null, title), h('dl', null, ...list.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])), ...more);
  // The cheapest thing the Lighthouse would sell right now.
  const next = UPGRADES.flatMap(u => { const l = nextLevel(app.meta, u.id); return l ? [{ ...l, name: u.name }] : []; }).sort((a, b) => a.cost - b.cost)[0];
  const ending = won ? `${duel ? 'The Bride falls' : 'The abbey is quiet'}. You have ${run.hp} HP left.` : duel ? 'The Bride survives. Try Water into Ice before a heavy hit.'
    : `${by ? `The ${FIGHTS[by]!.name.replace(/^The /, '')} took you` : 'You turned back'} in act ${run.act + 1}, at stop ${run.path.length} of ${R.STOPS}.`;
  return new Menu('end', here(run), h('h1', null, won ? 'The tide recedes' : 'Lost to the tide'), h('p', null, ending),
    h('div.sheets', null, sheet(duel ? 'This duel' : 'This run', rows),
      duel ? null : sheet('Pearls', [...earned.map((x): [string, string] => [x.label, `+${x.amount}`]), ['Earned', pearls(total)]],
        next ? h('p', { html: next.cost <= app.meta.pearls ? `Enough for <b class="gold">${next.name}</b> at the Lighthouse. ${next.text}.` : `${pearls(next.cost - app.meta.pearls)} more for <b class="gold">${next.name}</b> at the Lighthouse.` }) : null)),
    unlocked.length ? h('p.pearls', { html: `<b class="gold">New for the ${HEROES[run.hero]!.name}:</b> ${unlocked.map(id => cardName({ id, up: false })).join(' and ')} can now turn up in your runs` }) : null,
    duel ? null : h('div.relicRow.small', null, ...run.relics.map(relicIcon)),
    duel ? null : h('p.seed', null, `Seed ${run.seed}`),
    h('div.choices.row', null, duel ? null : h(`button.choice${next && next.cost <= app.meta.pearls ? '.primary' : ''}`, { 'data-nav': '', onclick: () => app.lighthouse() }, h('b', null, `Lighthouse · ${pearls(app.meta.pearls)}`)),
      h(`button.choice${duel || !next || next.cost > app.meta.pearls ? '.primary' : ''}`, { 'data-nav': '', onclick: again }, h('b', null, duel ? 'Fight again' : 'New run')), h('button.choice', { 'data-nav': '', onclick: () => app.title() }, h('b', null, 'Title'))));
}

/** An enemy's face for a round frame, cut from its figure around the head point in fighters.json. `share` is how much of the frame's width it gets, `tall` the height of the figure in % of the frame. Null while there is no art. */
function portrait(art: string, share = 1, tall = 220) {
  const from = artOf(art), url = artUrl(`fighters/${from}/idle` as AssetId), { anchor, points: { head }, sheets } = lookOf(from);
  if (!url || sheets.idle) return null;
  // The face sits a little below the middle, which leaves room for a hat or a crown. Without one it moves up, so no more than a tenth stays empty.
  const above = anchor.y * (1 - head.y), y = above - Math.min(24.2, above * tall - 40) / tall;
  const img = h<HTMLImageElement>('img', { src: url, alt: '', class: from === art ? '' : 'borrowed', style: `height:${tall}%;top:${50 - y * tall}%`,
    onload: () => { img.style.left = `${50 - (anchor.x * (img.naturalWidth / img.naturalHeight) - head.x * anchor.y) * tall / share}%`; } });
  return img;
}

/** Each node's name, and the act's tide where it stands. */
const hint = 'Choose the next stop', NODE_NAME: Record<string, string> = { fight: 'Fight', elite: 'Elite · Guards a relic', rest: 'Rest', event: 'Event', shop: 'Merchant', boss: 'Boss' };
class MapView extends Menu {
  constructor(app: App, run: R.Run) {
    // Runs left to right, so the whole journey fits on one screen. The offsets keep it from looking like a grid.
    const x = (n: MapNode) => (n.row === ROWS ? 91.5 : 8 + n.row * 10.1 + ((n.col * 37 + n.row * 53) % 11 - 5) * 0.16);
    const y = (n: MapNode) => (n.row === ROWS ? 31 : 14.6 + n.col * 8.5 + ((n.col * 29 + n.row * 71) % 13 - 6) * 0.1);
    const open = R.reachable(run), visited = (n: MapNode) => run.path.some(p => p.row === n.row && p.col === n.col);
    const boss = ENEMIES[run.bosses[run.act]!]!, face = portrait(boss.art), ahead = R.waiting(run), label = h('div.detail'), steps: string[] = [], tide = TIDES[run.act], box = h('div.tide', { hidden: true }), who = (n: MapNode) => (n.type === 'boss' ? undefined : FIGHTS[ahead.find(w => w.node === n)?.fight ?? '']);
    const name = (n: MapNode) => (n.type === 'boss' ? `Boss · ${boss.name}` : (who(n)?.name ?? NODE_NAME[n.type]!) + (who(n) && n.type === 'elite' ? ' · Elite, guards a relic' : '') + (n.tide && tide ? ` · ${tide.name}` : ''));
    for (const n of run.map.flat()) for (const c of n.next) {
      const to = run.map[n.row + 1]!.find(m => m.col === c)!, i = run.path.findIndex(p => p.row === n.row && p.col === n.col);
      const walked = i >= 0 && run.path[i + 1]?.col === c, next = i >= 0 && i === run.path.length - 1;
      steps.push(`<path class="${walked ? 'walked' : next ? 'next' : ''}" d="M${x(n)} ${y(n)}L${x(to)} ${y(to)}"/>`);
    }
    super('map', 'map', h('h2', null, actName(run.act)),
      h('div.paths', { html: `<svg viewBox="0 0 100 62.5">${steps.join('')}</svg>` }),
      ...run.map.flat().map(n => {
        // At the next stops you can see who is waiting. Two enemies share the frame.
        const foes = (who(n)?.enemies ?? []).map(id => ENEMIES[id]!), faces = foes.map(d => portrait(d.art, 1 / foes.length, 290)), seen = faces.length && faces.every(f => f) ? h('u', null, ...faces.map(f => h('s', null, f))) : null;
        const rules = new Map(foes.flatMap(d => d.traits.map(t => [t.name, traitText(t, d.kind)] as const)));
        const can = open.includes(n), painted = n.type === 'boss' && face, tell = () => {
          const flood = n.tide && tide ? tide : null;
          label.textContent = name(n); box.hidden = !flood && !rules.size;
          if (box.hidden) return;
          box.classList.toggle('who', !!rules.size);
          box.innerHTML = `<b>${name(n)}</b>${[...rules].map(([t, x]) => `<p><strong>${t}</strong> ${x}</p>`).join('')}${flood ? `<p>${rules.size ? `<strong>${flood.name}</strong> ` : ''}${flood.text}</p>` : ''}`;
          // Beside the stop, on whichever side has room.
          const low = y(n) > 34, side = foes.length ? 4.9 : 4;
          box.style.cssText = `${low ? `bottom:${62.5 - y(n) - 3}cqw` : `top:${Math.max(9, y(n) - 4)}cqw`};${x(n) > 55 ? `right:${100 - x(n) + side}cqw` : `left:${x(n) + side}cqw`}`;
        };
        return h(`button.node.${n.type}${painted ? '.painted' : ''}${n.tide && tide ? `.tidal.el-${ELEMENT_KEYS[tide.mark]}` : ''}${can ? '.open' : ''}${seen ? '.met' : ''}${visited(n) ? '.visited' : ''}`, {
          style: `left:${x(n)}cqw;top:${y(n)}cqw`, disabled: !can, 'data-nav': can, 'data-first': can && n === open[0], 'aria-label': name(n), title: n.tide || foes.length ? null : name(n),
          html: painted ? '' : (seen ? '' : icon(`map-${n.type}`)) + (n.tide && tide ? `<i>${glyph(tide.mark)}</i>` : ''), onpointerenter: tell, onnav: tell, onpointerleave: () => { box.hidden = true; label.textContent = hint; },
          onclick: () => { sfx.step(); app.go(R.travel(run, n.row, n.col)); },
        }, painted || seen, foes.length ? h('em', null, who(n)!.name) : null);
      }),
      h('div.bossName', null, h('b', null, boss.name), 'Boss'),
      h('div.legend', { html: ['fight', 'elite', 'event', 'shop', 'rest'].map(t => `<span>${icon(`map-${t}`)}${NODE_NAME[t]!.split(' ·')[0]}</span>`).join('') + (tide ? `<span class="flood el-${ELEMENT_KEYS[tide.mark]}">${glyph(tide.mark)}${tide.name}: ${tide.short}</span>` : '') }),
      box, label);
    label.textContent = hint;
  }
}
