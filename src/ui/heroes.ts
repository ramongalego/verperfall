// Where a run begins: who goes, and what they carry. One hero large, with how they play, the others below, and the relics to choose from.
import type { AssetId } from '../art/manifest.ts';
import { INTERFACE } from '../art/settings.ts';
import { relicIcon, type App, type View } from '../app.ts';
import { cardName } from '../content/cards.ts';
import { ELEMENTS } from '../content/elements.ts';
import { CAST, HEROES } from '../content/heroes.ts';
import { RELICS } from '../content/relics.ts';
import { access, needs, opened } from '../core/meta.ts';
import { hash } from '../core/rng.ts';
import { keepsakes, startHp } from '../core/run.ts';
import type { Element, HeroDef, Lesson } from '../core/types.ts';
import { sfx } from '../fx/sound.ts';
import { artUrl } from './assets.ts';
import { h } from './dom.ts';
import { chainLinks } from './hud.ts';
import { glyph, icon, niche } from './icons.ts';
import { portrait } from './screens.ts';

const round = (e: Element) => `<i class="round">${glyph(e)}</i>`;

/** The small picture beside a step. */
function picture(hero: HeroDef, step: Lesson): string {
  const { rule, finisher } = hero, some = Math.floor(finisher.links / 2);
  switch (step.show) {
    case 'react': return `${round(hero.elements[0]!)}${round(hero.elements[1]!)}<u>→</u>${chainLinks(1, 1)}`;
    case 'meter': return `${chainLinks(some, finisher.links)}<b>+${some * rule.damage}</b>`;
    case 'spend': return `${chainLinks(some, finisher.links, [], 0)}<u>→</u>${icon('attack')}`;
    case 'finisher': return `<span class="chain ready">${finisher.name} ${icon('attack')}${finisher.damage}</span>`;
  }
}

const painted = (id: string) => artUrl(`portraits/${id}`);

/** The face in the small arch, cut from the portrait. Until that is painted, from the figure that fights. */
function face(id: string) {
  const src = painted(id), { x, y, tall } = INTERFACE.face;
  return src ? h('img', { src, alt: '', style: `height:${tall}%;top:${54 - y * tall}%;left:50%;transform:translateX(${-x * 100}%)` }) : portrait(id, .74, 235);
}

export function heroes(app: App, seed: string, first: string): View {
  const figure = h('div.figure'), about = h('div.about', { role: 'status' }), row = h('div.cast');
  const go = h<HTMLButtonElement>('button.go', { 'data-nav': '' }, 'Begin');
  const open = CAST.filter(id => access(app.meta, id) === 'open'), next = CAST.find(id => !open.includes(id));
  let at = '', relic = '';
  const ready = () => { go.classList.toggle('shut', !relic); go.setAttribute('aria-disabled', String(!relic)); };
  const show = (id: string) => {
    if (id === at) return;
    at = id;
    const hero = HEROES[id]!, own = painted(id), art = own ?? artUrl(`fighters/${id}/idle` as AssetId);
    row.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', open[i] === id); b.setAttribute('aria-pressed', String(open[i] === id)); });
    figure.classList.toggle('painted', !!own);
    figure.innerHTML = art ? `<img src="${art}" alt="">` : '';
    about.innerHTML = `<h2>The ${hero.name}<small>${startHp(id, app.meta.levels)} HP</small></h2><p class="story">${hero.story}</p><div class="elements">${hero.elements.map(e => `<span>${round(e)}${ELEMENTS[e]}</span>`).join('')}</div>`
      + `<h3>${hero.rule.name}</h3>${hero.how.map(x => `<div class="step"><span>${picture(hero, x)}</span><p>${x.text}</p></div>`).join('')}`;
  };
  const begin = () => {
    // Nothing chosen yet: the relics light up instead.
    if (!relic) { sfx.deny(); gifts.animate([{ filter: 'none' }, { filter: 'brightness(1.9)' }, { filter: 'none' }], 420); return; }
    const start = () => { sfx.pick(); app.startRun(seed, at, relic); };
    if (app.savedRun()) app.confirm('Start over?', 'This ends your current run. You keep the pearls you earned.', 'New run', start); else start();
  };
  go.addEventListener('click', begin);
  row.append(...CAST.map(id => {
    // Whoever is still locked stays a surprise: no name, no picture, nothing to click.
    if (!open.includes(id)) return h('div.shut', { html: `<i>${niche(78, 104)}${icon('lock')}</i>` });
    const small = face(id);
    // With the keyboard or a controller, moving along the row is enough to look at someone.
    return h('button', { 'data-nav': '', onnav: () => show(id), onclick: () => { if (id !== at) sfx.pick(); show(id); } }, h('i', { html: niche(78, 104) }, small ? h('s', null, small) : null), h('span', null, `The ${HEROES[id]!.name}`));
  }));
  // Only promise a hero that is really there to be unlocked.
  if (next) row.append(h('p', { style: `--from:${open.length}` }, !HEROES[next] ? 'More heroes to come' : needs(app.meta, next) === 'win' ? 'Win a run' : `Win a battle as the ${HEROES[open.at(-1)!]!.name}`));
  // The same ones whoever is on show, so that a relic can decide who goes.
  const gifts = h('div.gifts', null, ...keepsakes(hash(seed), app.meta.levels, opened(app.meta, open[0]!)).map((id, i) => h('button', { 'data-nav': '', 'data-first': i === 0, 'aria-pressed': 'false', onclick: (e: Event) => {
    sfx.keep(); relic = id;
    gifts.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    ready();
    if (app.device_ !== 'mouse') app.highlight(go);
  } }, relicIcon(id), h('span', null, h('b', null, RELICS[id]!.name), RELICS[id]!.text))));
  show(open.includes(first) ? first : open[0]!);
  ready();
  const el = h('div.screen.heroes', null, figure, h('h1', null, 'Choose a hero'), about, h('h3.carry', null, 'Choose a starting relic', app.meta.bottle ? h('small', null, `You also start with ${cardName({ id: app.meta.bottle, up: false })}`) : null), gifts, h('button.back', { 'data-nav': '', onclick: () => app.title() }, 'Back'), row, go);
  return { kind: 'heroes', scene: 'title', el, back: () => app.title(), help: d => (d === 'pad' ? 'D-pad  Move    A  Choose    B  Back' : d === 'key' ? 'Arrows  Move    Z  Choose    X  Back' : '') };
}
