import { cardName, stats } from './content/cards.ts';
import { ELEMENTS, REACTIONS } from './content/elements.ts';
import { FIRST_HERO, HEROES } from './content/heroes.ts';
import { RELICS } from './content/relics.ts';
import { hash } from './core/rng.ts';
import { ACTS } from './content/enemies.ts';
import { foes, PACE, reactionText, resonance, strength } from './core/combat.ts';
import { bank, buy, goalText, newGoals, newMeta, opened, openGoals, parseMeta, witness, type Meta } from './core/meta.ts';
import { depth, newDuel, newRun, parseRun, type Run } from './core/run.ts';
import type { CardInst } from './core/types.ts';
import { trackFor } from './fx/score.ts';
import { music, sfx, tuneSound } from './fx/sound.ts';
import type { Command, Device, InputTarget } from './input/input.ts';
import { calm, saveSettings, settings } from './settings.ts';
import { TIMING } from './art/settings.ts';
import { artUrl, shareArt } from './ui/assets.ts';
import { Backdrop } from './ui/backdrop.ts';
import { Battle } from './ui/battle.ts';
import { cardShown } from './ui/card.ts';
import { h, wait } from './ui/dom.ts';
import { icon } from './ui/icons.ts';
import { reactionGuide } from './ui/reactionGuide.ts';
import { Nav } from './ui/nav.ts';
import { collection } from './ui/collection.ts';
import { heroes } from './ui/heroes.ts';
import { lighthouse } from './ui/progress.ts';
import * as S from './ui/screens.ts';

export interface View {
  kind: string;
  el: HTMLElement;
  /** A scene from art/settings/scenes.json. */
  scene: string;
  /** Where foreground scenery goes, if not simply behind the screen. */
  sceneFront?: HTMLElement;
  help(d: Device): string;
  start?(): void;
  resize?(): void;
  dispose?(): void;
  focus?(): void;
  adopt?(c: Command): void;
  /** Handles a command itself; otherwise the app moves a highlight between buttons. */
  command?(c: Command): boolean;
  back?(): void;
}
interface ModalOptions { keep?: () => void; closed?: () => void }

// The game's first name. Changing these would lose everyone's saved games.
const SAVE = 'saltwake.run', META = 'saltwake.meta';
export const actName = (act: number) => `Act ${act + 1} · ${ACTS[act]}`;

export class App implements InputTarget {
  run: Run | null = null;
  meta: Meta = newMeta();
  device_: Device = 'mouse';
  private stage: HTMLElement;
  private header = h('header');
  private scene = h('div#scene');
  private footer = h('footer');
  private cover = h('div#cover', { hidden: true });
  readonly backdrop: Backdrop;
  private view: View | null = null;
  private modal: ModalOptions | null = null;
  private nav = new Nav(() => (this.modal ? [this.cover] : [this.scene, this.header]));

  private store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

  /** The art playground passes its own store, so it never touches a real save. */
  constructor(stage: HTMLElement, store: App['store'] = localStorage) {
    this.stage = stage;
    this.store = store;
    this.backdrop = new Backdrop(stage);
    shareArt();
    try { this.meta = parseMeta(this.store.getItem(META)); } catch { /* storage blocked */ }
    stage.append(this.backdrop.el, this.scene, this.header, this.footer, this.cover);
    this.cover.addEventListener('click', e => { if (e.target === this.cover) this.closeModal(); });
    // Tab still works: whatever the browser focuses becomes the highlighted button.
    stage.addEventListener('focusin', e => { const t = e.target as HTMLElement; if (this.device_ === 'key' && t.matches('[data-nav]') && t !== this.nav.current) this.nav.focus(t); });
    new ResizeObserver(() => this.view?.resize?.()).observe(stage);
    document.addEventListener('fullscreenchange', () => { if (this.menuOpen) this.showMenu(); });
  }

  // ---------------------------------------------------------------- saving

  savedRun(): Run | null { try { return parseRun(this.store.getItem(SAVE)); } catch { return null; } }
  /** Only real runs are saved; the practice duel never touches them. */
  save(run: Run) {
    const met = run.mode === 'run' && run.screen.k !== 'end' && this.run?.seed === run.seed ? newGoals(this.meta, run).filter(g => !this.run!.feats.includes(g.id)) : [];
    this.run = run;
    met.forEach((g, i) => setTimeout(() => this.cheer(`${goalText(g, run.hero)}`, g.pearls), 900 + i * 1900));
    if (run.mode !== 'run') return;
    try { if (run.screen.k === 'end') this.store.removeItem(SAVE); else this.store.setItem(SAVE, JSON.stringify(run)); } catch { /* storage full or blocked */ }
  }

  // ---------------------------------------------------------------- moving between screens

  private saveMeta(m: Meta) { this.meta = m; try { this.store.setItem(META, JSON.stringify(m)); } catch { /* storage full or blocked */ } }
  upgrade(id: string) { this.saveMeta(buy(this.meta, id)); }
  /** Back to a first-time player. The player's settings stay. */
  private reset() {
    try { this.store.removeItem(SAVE); this.store.removeItem(META); } catch { /* storage blocked */ }
    this.meta = newMeta(); this.waiting = '';
    this.title();
  }
  /** Puts a card in the bottle for the next run. */
  keep(id: string) { this.saveMeta({ ...this.meta, bottle: id }); }

  title() { this.run = null; this.show(new S.Title(this)); }
  lighthouse() { this.run = null; this.show(lighthouse(this)); }
  collection(tab?: Parameters<typeof collection>[1]) { this.run = null; this.show(collection(this, tab)); }
  /** The next random run. Its relics are on show before it begins, so it waits here until it is played: going back and forth does not deal new ones. */
  private waiting = '';
  /** Choose who goes and what they carry, for a random run or for a seed. */
  heroes({ seed, hero = FIRST_HERO }: { seed?: string; hero?: string } = {}) {
    this.run = null;
    this.waiting ||= Math.random().toString(36).slice(2, 8).toUpperCase();
    this.show(heroes(this, seed ?? this.waiting, hero));
  }
  startRun(seed: string, hero: string, relic: string) {
    // A run you walk away from still pays for the stops you cleared.
    const old = this.savedRun();
    if (old) this.saveMeta(bank(this.meta, old, false));
    if (seed === this.waiting) this.waiting = '';
    const { levels, bottle } = this.meta;
    if (bottle) this.saveMeta({ ...this.meta, bottle: null });
    this.go(newRun(seed, hash(seed), levels, hero, opened(this.meta, hero), relic, bottle));
  }
  startDuel() { this.go(newDuel((Math.random() * 2 ** 32) | 0)); }
  go(run: Run) {
    const s = run.screen, seen = witness(this.meta, this.run, run);
    this.save(run);
    if (s.k === 'end' && run.mode === 'run') this.saveMeta(bank(seen, run)); else if (seen !== this.meta) this.saveMeta(seen);
    this.show(s.k === 'combat' ? new Battle(this, s.combat) : S.screenFor(this, run, seen));
  }
  show(view: View) {
    this.closeModal(true);
    this.view?.dispose?.();
    this.view = view;
    this.nav.clear();
    this.stage.dataset.view = view.kind;
    this.scene.replaceChildren(view.el);
    this.backdrop.show(view.scene, this.run?.mode === 'run' ? this.run.act : 0);
    if (view.sceneFront) view.sceneFront.append(this.backdrop.front); else this.backdrop.el.after(this.backdrop.front);
    music(trackFor(this.run));
    view.el.animate([{ opacity: 0 }, { opacity: 1 }], TIMING.screen);
    this.drawHeader();
    view.start?.();
    this.refreshHelp();
    if (this.device_ !== 'mouse') this.focusDefault();
  }
  /** The controls line at the bottom. Battles call this when the choices change. */
  refreshHelp() { if (this.view) this.footer.textContent = this.view.help(this.device_); }
  /** The gold last shown, so new gold can be counted in. */
  private purse: number | null = null;
  private drawHeader() {
    const run = this.run, had = this.purse;
    this.purse = run?.gold ?? null;
    this.header.hidden = !run || this.view?.kind === 'end';
    if (!run) return;
    const battle = this.view?.kind === 'combat', button = (label: string, onclick: () => void, symbol = '', n = '') => battle && symbol
      ? h('button.symbol', { 'data-nav': '', onclick, 'aria-label': label, title: label, html: icon(symbol) + (n && `<b>${n}</b>`) })
      : h('button', { 'data-nav': '', onclick }, label);
    this.header.replaceChildren(...[
      h('b', null, 'VESPERFALL'),
      h('span', null, run.mode === 'duel' ? 'PRACTICE DUEL' : `ACT ${run.act + 1} · STOP ${depth(run)}`),
      run.mode === 'duel' ? null : h('div#relics', null, battle ? null : h('strong', null, `${run.hp} / ${run.maxHp} HP`), battle ? null : h('strong.coins', null, `${run.gold} gold`), ...run.relics.map(relicIcon)),
      h('nav', null, button('Reactions', () => this.showReactions(), 'reactions'),
        ...(run.mode === 'run' ? [button(`Deck · ${run.deck.length}`, () => this.showCards('Your deck', run.deck), 'deck', String(run.deck.length)),
          // In a fight the relics explain themselves when you point at them. Without a mouse this is the only way in.
          ...(battle && this.device_ === 'mouse' ? [] : [button('Relics', () => this.showRelics())])] : []),
        button('Menu', () => this.showMenu(), 'menu')),
    ].filter(e => e !== null));
    if (run.mode === 'run' && had !== null && run.gold > had && !battle && !calm()) void this.countGold(had, run.gold);
  }
  /** A relic that counts something says how far it is. */
  tally(id: string, text: string) { document.querySelector<HTMLElement>(`#relics [data-relic="${id}"]`)?.setAttribute('data-tally', text); }
  /** Counts new gold in, coin by coin. */
  private async countGold(from: number, to: number) {
    const el = this.header.querySelector<HTMLElement>('.coins');
    if (!el) return;
    sfx.gold();
    el.animate([{ scale: 1.25, color: 'var(--bright)' }, { scale: 1 }], TIMING.count);
    for (let i = 1, steps = Math.min(12, to - from); i <= steps && el.isConnected; i++) { el.textContent = `${Math.round(from + ((to - from) * i) / steps)} gold`; await wait(TIMING.count / steps); }
  }
  /** A goal is met: a quiet line in the corner. The pearls come at the end of the run. */
  private cheer(text: string, pearls: number) {
    this.stage.querySelector('.cheer')?.remove();
    const line = h('div.cheer', { role: 'status' }, h('span', null, 'Goal met'), h('b', null, text), h('span.count', null, `+${pearls}`, h('i.pearl')));
    this.stage.append(line); sfx.pearl(0.5);
    setTimeout(() => line.remove(), TIMING.cheer);
  }
  headerButtons(): HTMLElement[] { return [...this.header.querySelectorAll<HTMLElement>('nav button')]; }

  // ---------------------------------------------------------------- input

  device(d: Device) {
    if (d === this.device_) return;
    this.device_ = d;
    this.refreshHelp();
    this.stage.dataset.device = d;
    if (d === 'mouse') this.nav.clear();
    else if (this.modal || !this.view?.focus) this.focusDefault();
    this.view?.focus?.();
  }
  command(c: Command, d: Device) {
    if (d !== this.device_) { if (!this.modal) this.view?.adopt?.(c); const first = !this.view?.command || !!this.modal; this.device(d); if (first && ['left', 'right', 'up', 'down'].includes(c)) return; }
    if (this.modal) {
      if (c === 'back' || c === 'menu') return this.closeModal();
      if (c === 'keep') return this.modal.keep?.();
      if (c === 'aim' || c === 'finish') return;
      if (c === 'ok' || c === 'end') { if (this.nav.current) this.nav.current.click(); else this.closeModal(); return; }
      if (c === 'guide') return;
      if (!this.nav.move(c) && (c === 'up' || c === 'down')) this.cover.firstElementChild?.scrollBy({ top: c === 'down' ? 120 : -120, behavior: 'smooth' });
      return;
    }
    if (this.view?.command?.(c)) return;
    if (c === 'aim' || c === 'finish') return;
    if (c === 'ok' || c === 'end') { this.nav.current?.click(); return; }
    if (c === 'back') return this.view?.back?.();
    if (c === 'menu') return this.showMenu();
    if (c === 'guide') return this.showReactions();
    if (c !== 'keep' && this.nav.move(c)) sfx.move();
  }
  focusDefault() {
    const o = this.nav.options();
    if (!this.modal && this.view?.command) return;
    this.nav.focus(o.find(e => e.hasAttribute('data-first')) ?? o.find(e => e.classList.contains('primary')) ?? o[0]);
  }
  /** Moves the keyboard or controller highlight. */
  highlight(el: HTMLElement) { this.nav.focus(el); }
  clearFocus() { this.stage.querySelectorAll('.nav-on').forEach(e => e.classList.remove('nav-on')); }
  async fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { /* not allowed here */ }
  }

  // ---------------------------------------------------------------- windows

  get modalOpen() { return !!this.modal; }
  private menuOpen = false;
  openModal(content: HTMLElement, options: ModalOptions = {}) {
    const box = h('div#box', null, h('button#close', { 'aria-label': 'Close', onclick: () => this.closeModal(), html: icon('close') }), content);
    this.menuOpen = false;
    this.modal = options;
    this.nav.clear();
    this.cover.replaceChildren(box);
    this.cover.hidden = false;
    this.view?.focus?.();
    if (this.device_ !== 'mouse') this.focusDefault();
  }
  closeModal(quiet = false) {
    if (!this.modal) return;
    const { closed } = this.modal;
    this.modal = null; this.menuOpen = false;
    this.cover.hidden = true;
    this.cover.replaceChildren();
    this.nav.clear();
    if (quiet) return;
    if (this.view?.focus) this.view.focus(); else if (this.device_ !== 'mouse') this.focusDefault();
    closed?.();
  }

  showReactions() {
    const c = this.run?.screen.k === 'combat' ? this.run.screen.combat : null, hero = HEROES[this.run?.hero ?? FIRST_HERO]!, own = this.run?.mode === 'duel' ? null : hero.rule, relics = this.run?.relics ?? [];
    // Freeze says what it does to whoever you are fighting, and outside a fight to bosses too.
    const freeze = c?.hero && foes(c).every(f => f.thawed) ? 'Halve its attack.' : c ? REACTIONS['02']!.text : `${REACTIONS['02']!.text} Bosses only lose half their attack.`;
    this.openModal(reactionGuide({
      met: this.run?.mode === 'run' ? this.run.elements.slice(0, this.run.shown) : null,
      own: own ? { hero: hero.name, name: own.name, text: own.text } : null,
      finisher: this.run?.mode === 'run' ? { name: hero.finisher.name, text: hero.finisher.text } : null,
      start: hero.elements.map(e => ELEMENTS[e]), hand: c?.handSize ?? PACE.hand, strict: this.run?.mode === 'duel',
      left: k => (c ? strength(c, k) : 1),
      text: (k, weak) => (k === 'same' ? `+${resonance(c ?? { relics, resonances: 0 })} damage.` : k === '02' && !weak ? freeze : reactionText({ relics }, k, weak)),
    }));
  }
  showCards(title: string, cards: CardInst[]) {
    const sorted = title === 'Your deck' ? [...cards].sort((a, b) => stats(a).element - stats(b).element || cardName(a).localeCompare(cardName(b))) : cards;
    this.openModal(h('div', null, h('h2', null, title), sorted.length ? h('div.grid', null, ...sorted.map(c => cardShown(c))) : h('p', null, 'Empty')));
  }
  showRelics() {
    const ids = this.run?.relics ?? [];
    this.openModal(h('div', null, h('h2', null, 'Relics'), ids.length ? h('div.relicList', null, ...ids.map(id => h('div', null, relicIcon(id), h('div', { html: `<b class="gold">${RELICS[id]!.name}</b><br>${RELICS[id]!.text}` })))) : h('p', null, 'No relics yet')));
  }
  /** Shows what a choice would change, and asks. */
  compare(question: string, detail: string, cards: HTMLElement[], yes: string, act: () => void) {
    this.openModal(h('div.compare', null, h('h2', null, question), h('div.beforeAfter', null, ...cards), h('p', null, detail),
      h('div.buttons', null, h('button.secondary', { 'data-nav': '', onclick: () => this.closeModal() }, 'Choose another'), h('button.primary', { 'data-nav': '', 'data-first': '', onclick: () => { this.closeModal(true); act(); } }, yes))));
  }
  confirm(question: string, detail: string, yes: string, act: () => void) {
    this.openModal(h('div.confirm', null, h('h2', null, question), h('p', null, detail),
      h('button.primary', { 'data-nav': '', onclick: () => { this.closeModal(); act(); } }, yes),
      h('button.secondary', { 'data-nav': '', 'data-first': '', onclick: () => this.closeModal() }, 'Cancel')));
  }
  askSeed() {
    const input = h<HTMLInputElement>('input', { maxlength: 24, placeholder: 'Seed', 'aria-label': 'Seed', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } if (e.key === 'Escape') this.closeModal(); } });
    const go = () => { const v = input.value.trim().toUpperCase(); if (v) return this.heroes({ seed: v }); note.textContent = 'Enter a seed first.'; sfx.deny(); input.focus(); };
    const note = h('p.warn', { role: 'status' }), day = new Date(), today = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    this.openModal(h('div.confirm', null, h('h2', null, 'Play a seed'), h('p', null, 'The same seed gives the same run, if your unlocks and Lighthouse upgrades match.'), input, note, h('button.primary', { 'data-nav': '', onclick: go }, 'Begin'),
      h('button.secondary', { 'data-nav': '', onclick: () => this.heroes({ seed: today }) }, `Today’s run · ${today}`)));
    input.focus();
  }
  showMenu() {
    const run = this.run, at = this.menuOpen ? this.nav.options().indexOf(this.nav.current!) : -1;
    const level = (n: number) => (n ? '●'.repeat(n) + '○'.repeat(5 - n) : 'Off');
    const row = (label: string, value: string, change: () => void) => h('button.setting', { 'data-nav': '', onclick: () => { change(); saveSettings(); tuneSound(); sfx.pick(); this.showMenu(); } }, h('span', null, label), h('b', null, value));
    this.openModal(h('div.menu', null, h('h2', null, run ? 'Paused' : 'Settings'),
      run?.mode === 'run' && run.screen.k !== 'end' && openGoals(this.meta).length ? h('div.aims', null, h('b.gold', null, 'Goals'), ...openGoals(this.meta).map(g => h(`span${run.feats.includes(g.id) ? '.met' : ''}`, null, goalText(g, run.hero), h('i', null, run.feats.includes(g.id) ? 'Done' : `${g.pearls} pearls`)))) : null,
      row('Music', level(settings.music), () => (settings.music = (settings.music + 1) % 6)),
      row('Sound', level(settings.sound), () => (settings.sound = (settings.sound + 1) % 6)),
      row('Sea sounds', level(settings.sea), () => (settings.sea = (settings.sea + 1) % 6)),
      row('Screen shake', settings.shake ? 'On' : 'Off', () => (settings.shake = !settings.shake)),
      row('Reduce motion', settings.calm ? 'On' : 'Off', () => (settings.calm = !settings.calm)),
      h('button.setting', { 'data-nav': '', onclick: () => void this.fullscreen() }, h('span', null, 'Fullscreen'), h('b', null, document.fullscreenElement ? 'On' : 'Off')),
      run?.mode === 'duel' ? h('button.secondary', { 'data-nav': '', onclick: () => this.startDuel() }, 'Restart duel') : null,
      run?.mode === 'run' && run.screen.k !== 'end' ? h('button.secondary', { 'data-nav': '', onclick: () => this.confirm('Abandon this run?', 'Your run ends now. You keep the pearls you earned.', 'Abandon run', () => this.go({ ...this.run!, screen: { k: 'end', won: false } })) }, 'Abandon run') : null,
      run ? h('button.primary', { 'data-nav': '', onclick: () => { this.closeModal(true); this.title(); } }, run.mode === 'run' ? 'Save and quit' : 'Quit')
        : h('button.secondary', { 'data-nav': '', onclick: () => this.confirm('Reset all progress?', 'You lose your pearls, upgrades, unlocks, collection and saved run. You can’t undo this.', 'Reset progress', () => this.reset()) }, 'Reset progress')));
    this.menuOpen = true;
    if (this.device_ !== 'mouse') this.nav.focus(this.nav.options()[Math.max(0, at)]);
  }
}

export function relicIcon(id: string): HTMLElement {
  const r = RELICS[id]!, url = artUrl(`relics/${id}`);
  return h(`div.relic${url ? '.painted' : ''}`, { 'data-relic': id, title: `${r.name}: ${r.text}`, style: url ? `background-image:url('${url}')` : '' }, url ? null : r.name.split(' ').map(w => w[0]).join(''));
}
