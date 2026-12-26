// What stays between runs, on screen: the pearl bar a finished run fills, and the Lighthouse the pearls are spent at.
import { relicIcon, type App, type View } from '../app.ts';
import { SCENES, TIMING } from '../art/settings.ts';
import { cardName, stats } from '../content/cards.ts';
import { FIGHTS } from '../content/enemies.ts';
import { GOALS } from '../content/goals.ts';
import { HEROES } from '../content/heroes.ts';
import { UPGRADES, type Upgrade } from '../content/lighthouse.ts';
import { RELICS } from '../content/relics.ts';
import { bar, goalText, nextLevel, openGoals, payout, pour, type Bars, type Meta } from '../core/meta.ts';
import * as R from '../core/run.ts';
import { sfx } from '../fx/sound.ts';
import { calm } from '../settings.ts';
import { artUrl } from './assets.ts';
import { cardButton, cardShown, explain } from './card.ts';
import { h } from './dom.ts';
import { icon, niche } from './icons.ts';

const pearl = () => h('i.pearl');
const count = (n: number) => h('span.count', null, String(n), pearl());
const help = (d: string) => (d === 'pad' ? 'D-pad  Move    A  Choose    B  Back' : d === 'key' ? 'Arrows  Move    Z  Choose    X  Back' : '');

// ---------------------------------------------------------------- the end of a run

/** Cards worth keeping in the bottle: one of each, never one the hero starts with anyway or a dead one. */
const keepable = (run: R.Run) => [...new Set(run.deck.filter(c => !stats(c).inert && !['starter', 'junk'].includes(stats(c).rarity) && !HEROES[run.hero]!.deck.includes(c.id)).map(c => c.id))];

/** As many lines as fit above the run's numbers. */
const ROWS = 7;

/** The end of a real run. `before` is what the player had when it ended: the bar fills from there, pearl by pearl, and stops to turn over whatever it opens. Which bar it is, the hero's own or the shared one, only shows in what comes next. */
export function ending(app: App, run: R.Run, { won, by }: Extract<R.Screen, { k: 'end' }>, before: Meta): View {
  const t = run.tally, after = app.meta, late = before.earned - before.told;
  const paid = [...(late ? [{ label: 'From an earlier run', amount: late, goal: undefined }] : []), ...payout(before, run)], more = paid.length > ROWS ? paid.filter(x => x.goal).slice(ROWS - 1 - paid.filter(x => !x.goal).length) : [];
  // A first run can meet a lot of goals at once: the last ones share a row, so everything fits.
  const rows = more.length > 1 ? [...paid.filter(x => !more.includes(x)), { label: `${more.length} more goals`, amount: more.reduce((n, x) => n + x.amount, 0), goal: true as const }] : paid;
  const { hero } = run, name = HEROES[hero]!.name;
  let shown: Bars = before, hurry = calm(), gone = false, done = false, carry: HTMLButtonElement | null = null;
  const waits = new Set<() => void>();
  const pause = (ms: number) => (hurry ? Promise.resolve() : new Promise<void>(go => { const end = () => { clearTimeout(timer); waits.delete(end); go(); }, timer = setTimeout(end, ms); waits.add(end); }));

  const level = h('span.level'), left = h('span.left'), fill = h('i'), track = h('div.track', null, fill), prize = h('div.prize'), meter = h('div.meter', null, level, left, track, prize);
  const draw = (full = false) => {
    const b = bar(shown, hero), next = b.cost === null ? null : R.opens(hero, b.own, b.at), n = next ? next.cards.length + next.relics.length : 0, kind = next?.relics.length ? 'relic' : 'card';
    const part = full || b.cost === null ? 1 : b.into / b.cost;
    fill.style.width = `${part * 100}%`;
    if (full) return 1;
    level.textContent = b.cost === null ? 'Max level' : `Level ${b.level + 1}`;
    left.textContent = next ? `${b.cost! - b.into} more pearl${b.cost! - b.into === 1 ? '' : 's'} for ${n} new ${b.own ? `${name} ` : ''}${kind}${n === 1 ? '' : 's'}` : 'Everything is unlocked';
    prize.innerHTML = niche(84, 112) + (next ? `<b class="${kind}">?</b>` : icon('light-hearth'));
    return part;
  };
  draw();

  const list = rows.map(r => ({ ...r, el: h(`div.row${r.goal ? '.goal' : ''}`, null, h('span', null, r.label), h('span.pearls', { style: `--step:${Math.min(1.4, 15.6 / r.amount)}cqw` }, ...Array.from({ length: r.amount }, pearl))) }));
  const open = openGoals(after), goals = h('div.goals', null, h('h3', null, 'Goals', h('small', null, `${after.goals.length} of ${GOALS.length}`)),
    ...(open.length ? open.map(g => h('div.row', null, h('span', null, goalText(g, run.hero)), count(g.pearls))) : [h('div.row', null, h('span', null, 'All done'))]));
  const facts = [`${t.fights} ${t.fights === 1 ? 'fight' : 'fights'} won`, `${t.turns} turns`, `${t.damage} damage`, `Biggest hit ${t.best}`, `${t.reactions} reactions`, `Seed ${run.seed}`];
  const rich = UPGRADES.some(u => (nextLevel(after, u.id)?.cost ?? Infinity) <= after.pearls);
  const keep = keepable(run);
  if (after.levels.bottle && keep.length) carry = h<HTMLButtonElement>('button.keep', { 'data-nav': '', onclick: () => choose(), html: `${icon('light-bottle')}<span>Keep a card</span>` });
  const choose = () => app.openModal(h('div', null, h('h2', null, 'Message in a Bottle'), h('p', null, 'Choose a card to take into your next run. It loses its upgrade.'),
    h('div.grid', null, ...keep.map(id => cardButton({ id, up: false }, () => { sfx.keep(); app.keep(id); carry!.lastElementChild!.textContent = cardName({ id, up: false }); carry!.classList.add('on'); app.closeModal(); }, { 'data-nav': '' })))));
  const foot = h('div.foot', { hidden: true }, h('button', { 'data-nav': '', onclick: () => app.title() }, 'Title'), carry,
    h(`button${rich ? '.glow' : ''}`, { 'data-nav': '', onclick: () => app.lighthouse() }, 'Lighthouse', count(after.pearls)),
    h('button.go', { 'data-nav': '', 'data-first': '', onclick: () => app.heroes({ hero: run.hero }) }, 'New run'));

  /** One pearl falls into the bar. Resolves when it lands. */
  const drop = async (from: HTMLElement) => {
    from.classList.add('spent');
    if (!hurry) {
      const box = el.getBoundingClientRect(), a = from.getBoundingClientRect(), b = track.getBoundingClientRect(), stands = bar(shown, hero), size = a.width;
      const x0 = a.x - box.x, y0 = a.y - box.y, x1 = b.x - box.x + b.width * Math.min(.985, (stands.into + 1) / (stands.cost ?? 1)) - size / 2, y1 = b.y - box.y + b.height / 2 - size / 2;
      const fly = h('i.pearl.fly', { style: `width:${size}px;height:${size}px` }), bend = (x1 - x0) * .2 + size * 2;
      el.append(fly);
      const move = fly.animate([{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x0 + bend}px,${y0 + (y1 - y0) * .42}px) scale(1.25)`, offset: .5 }, { transform: `translate(${x1}px,${y1}px)` }], { duration: TIMING.pearl, easing: 'cubic-bezier(.45,0,.7,1)' });
      const end = () => move.finish();
      waits.add(end); await move.finished.catch(() => {}); waits.delete(end); fly.remove();
    }
    if (gone) return;
    const was = bar(shown, hero);
    shown = pour(shown, hero);
    const full = bar(shown, hero).level > was.level;
    if (!hurry) { sfx.pearl(was.cost ? (was.into + 1) / was.cost : 1); track.animate([{ filter: 'brightness(1.22)' }, { filter: 'none' }], 260); }
    draw(full);
    return full;
  };
  /** The bar is full: what it opened turns over, one after another. Waits for the player. */
  const reveal = ({ own, at }: ReturnType<typeof bar>) => new Promise<void>(go => {
    const { cards, relics } = R.opens(hero, own, at);
    const faces = [...cards.map(id => { const c = { id, up: false }; return { face: h('div.face', null, cardShown(c)), name: '', text: explain(c).join(' ') }; }), ...relics.map(id => ({ face: h('div.face.idol', { html: niche(118, 156) }, relicIcon(id)), name: RELICS[id]!.name, text: RELICS[id]!.text }))];
    const next = h<HTMLButtonElement>('button.go', { 'data-nav': '', 'data-first': '', disabled: !calm(), onclick: () => { sfx.pick(); sheet.remove(); at_ = null; go(); } }, 'Continue');
    const turns = faces.map(f => h('div.turn', null, h('div.flip', null, h('div.rear'), f.face), h('div.says', null, f.name ? h('b', null, f.name) : null, h('span', null, f.text))));
    const sheet = h('div.reveal', { role: 'status' }, h('h2', null, `New ${relics.length ? 'relic' : 'card'}${faces.length === 1 ? '' : 's'}${own ? ` for the ${name}` : ''}`), h('p', null, 'You can find these from your next run on.'), h('div.turns', null, ...turns), next);
    at_ = next;
    el.append(sheet);
    const show = () => { if (gone) return; next.disabled = false; if (app.device_ !== 'mouse') app.highlight(next); };
    if (calm()) { sfx.reveal(); turns.forEach(x => x.classList.add('up')); return show(); }
    turns.forEach((x, i) => setTimeout(() => { if (gone) return; x.classList.add('up'); sfx.reveal(i * 2); }, 350 + i * TIMING.reveal * .55));
    setTimeout(show, 350 + turns.length * TIMING.reveal * .55 + 200);
  });
  let at_: HTMLButtonElement | null = null;

  const play = async () => {
    const all = rows.reduce((n, r) => n + r.amount, 0), gap = Math.max(26, Math.min(TIMING.pearlGap, 2600 / all));
    let sent = shown, last: Promise<unknown> = Promise.resolve();
    await pause(TIMING.pearl);
    for (const row of list) {
      row.el.classList.add('on');
      await pause(gap * 2);
      for (const p of row.el.querySelectorAll<HTMLElement>('.pearl')) {
        if (gone) return;
        const stands = bar(sent, hero);
        last = drop(p); sent = pour(sent, hero);
        if (bar(sent, hero).level === stands.level) { await pause(gap); continue; }
        // This one fills it. Everything waits for it to land, and for what it opens.
        await last;
        if (gone) return;
        meter.classList.add('full');
        await pause(260);
        // Hurrying ends here, so that nobody clicks a new card away unseen.
        hurry = calm();
        await reveal(stands);
        meter.classList.remove('full');
        fill.style.transition = 'none'; draw(); void fill.offsetWidth; fill.style.transition = '';
        await pause(180);
      }
    }
    await last;
    if (gone) return;
    done = true;
    delete view.command;
    receipt.classList.add('done'); goals.classList.add('on'); foot.hidden = false; line.classList.add('on');
    if (app.device_ !== 'mouse') app.focusDefault();
  };
  const skip = () => { hurry = true; [...waits].forEach(f => f()); };
  const receipt = h('div.paid', null, h('h3', null, 'This run'), ...(list.length ? list.map(r => r.el) : [h('div.row.on', null, h('span', null, 'No stops cleared'))]));
  const line = h('p.facts', null, ...facts.map(f => h('span', null, f)));
  const where = won ? `You beat the Ash Heron with ${run.hp} HP left.` : `${by ? `Killed by the ${FIGHTS[by]!.name.replace(/^The /, '')}` : 'Run abandoned'} · Act ${run.act + 1}, stop ${run.path.length} of ${R.STOPS}`;
  const el = h('div.screen.end.after', { onpointerdown: () => { if (!done && !at_) skip(); } }, h('h1', null, won ? 'The tide recedes' : 'Lost to the tide'), h('p.where', null, where), meter,
    receipt, goals, line, foot);
  const view: View = {
    kind: 'end', scene: SCENES.battles[run.act]!, el, start: () => void play(), dispose: () => { gone = true; skip(); }, back: () => app.title(),
    help: d => (d === 'mouse' ? '' : help(d)),
    // Until everything is counted, any button hurries it along. Then the usual highlight takes over.
    command: c => { if (c === 'menu') return false; if (at_) { if (['ok', 'end', 'back'].includes(c) && !at_.disabled) at_.click(); } else skip(); return true; },
  };
  return view;
}

// ---------------------------------------------------------------- the Lighthouse

/** An upgrade's picture: the painted one if there is one, otherwise the stand-in. */
const picture = (id: string) => { const url = artUrl(`lighthouse/${id}`); return url ? h('img', { src: url, alt: '' }) : h('span.motif', { html: icon(`light-${id}`) }); };
const lit = (m: Meta) => UPGRADES.reduce((n, u) => n + (m.levels[u.id] ?? 0), 0) / UPGRADES.reduce((n, u) => n + u.levels.length, 0);

/** Permanent upgrades. Every one bought lights a candle, and the tower burns brighter. */
export function lighthouse(app: App): View {
  const purse = h('div.purse'), box = h('div.about', { role: 'status' }), glow = h('div.glow'), beam = h('div.beam');
  let at: Upgrade = UPGRADES[0]!;
  const tell = (u: Upgrade, note = '') => {
    at = u;
    const have = app.meta.levels[u.id] ?? 0, next = u.levels[have], now = u.levels[have - 1];
    box.innerHTML = `<b>${u.name}</b>${note ? `<span>${note}</span>` : now && next ? `<span>Now: ${now.text}</span><span>Next: ${next.text}</span>` : `<span>${(next ?? now)!.text}</span>`}`;
    cells.forEach((c, i) => c.classList.toggle('on', UPGRADES[i] === u));
  };
  const cells = UPGRADES.map(u => h('button.shrine', { 'data-nav': '', onpointerenter: () => tell(u), onnav: () => tell(u), onclick: () => light(u) }));
  const draw = () => {
    const m = app.meta, part = lit(m);
    purse.replaceChildren(count(m.pearls));
    glow.style.setProperty('--lit', String(part)); beam.style.setProperty('--lit', String(part));
    UPGRADES.forEach((u, i) => {
      const have = m.levels[u.id] ?? 0, next = nextLevel(m, u.id), cell = cells[i]!;
      cell.classList.toggle('lit', have > 0); cell.classList.toggle('full', !next); cell.classList.toggle('dear', !!next && next.cost > m.pearls);
      cell.setAttribute('aria-label', `${u.name}. ${next ? `${next.text}, ${next.cost} pearls` : 'Fully upgraded'}`);
      cell.replaceChildren(h('i', { html: niche(118, 156) }, picture(u.id), h('u', null, ...u.levels.map((_, k) => h(`s${k < have ? '.lit' : ''}`)))), h('b', null, u.name), next ? count(next.cost) : h('span.count', null, 'Max'));
    });
  };
  const light = (u: Upgrade) => {
    const next = nextLevel(app.meta, u.id), cell = cells[UPGRADES.indexOf(u)]!;
    if (!next) return void sfx.deny();
    if (next.cost > app.meta.pearls) { sfx.deny(); const n = next.cost - app.meta.pearls; purse.animate([{ translate: 0 }, { translate: '-.5cqw' }, { translate: '.5cqw' }, { translate: 0 }], 260); return tell(u, `You need ${n} more ${n === 1 ? 'pearl' : 'pearls'}.`); }
    app.upgrade(u.id);
    draw(); tell(u); sfx.kindle();
    if (calm()) return;
    cell.animate([{ filter: 'brightness(3)', scale: 1.08 }, { filter: 'none', scale: 1 }], { duration: 620, easing: 'ease-out' });
    cell.querySelector('u s.lit:nth-last-child(1 of .lit)')?.animate([{ scale: 2.6, filter: 'brightness(2)' }, { scale: 1, filter: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    glow.animate([{ scale: 1.7, opacity: 1 }, { scale: 1 }], { duration: 1100, easing: 'ease-out' });
    beam.animate([{ opacity: 1, rotate: '-9deg' }, { opacity: 1, rotate: '5deg', offset: .55 }, { rotate: '0deg' }], { duration: 1300, easing: 'ease-in-out' });
  };
  draw(); tell(UPGRADES.find(u => (nextLevel(app.meta, u.id)?.cost ?? Infinity) <= app.meta.pearls) ?? at);
  cells[UPGRADES.indexOf(at)]!.setAttribute('data-first', '');
  const el = h('div.screen.lighthouse', null, glow, beam, h('h2', null, 'The Lighthouse'), purse, h('div.shrines', null, ...cells), box,
    h('button.back', { 'data-nav': '', onclick: () => app.title() }, 'Back'), h('button.go', { 'data-nav': '', onclick: () => app.heroes() }, 'New run'));
  return { kind: 'lighthouse', scene: 'lighthouse', el, back: () => app.title(), help };
}
