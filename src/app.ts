import { cardName, stats } from './content/cards.ts';
import { ELEMENTS } from './content/elements.ts';
import { FIRST_HERO, HEROES } from './content/heroes.ts';
import { RELICS } from './content/relics.ts';
import { hash } from './core/rng.ts';
import { ACTS } from './content/enemies.ts';
import { PACE, strength } from './core/combat.ts';
import { bank, buy, newMeta, parseMeta, rank, witness, type Meta } from './core/meta.ts';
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
const ROMAN = ['I', 'II', 'III'];
export const actName = (act: number) => `Act ${ROMAN[act]} · ${ACTS[act]}`;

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
    this.run = run;
    if (run.mode !== 'run') return;
    try { if (run.screen.k === 'end') this.store.removeItem(SAVE); else this.store.setItem(SAVE, JSON.stringify(run)); } catch { /* storage full or blocked */ }
  }

  // ---------------------------------------------------------------- moving between screens

  private saveMeta(m: Meta) { this.meta = m; try { this.store.setItem(META, JSON.stringify(m)); } catch { /* storage full or blocked */ } }
  upgrade(id: string) { this.saveMeta(buy(this.meta, id)); this.lighthouse(id); }

  title() { this.run = null; this.show(new S.Title(this)); }
  lighthouse(at?: string) { this.run = null; this.show(S.lighthouse(this, at)); }
  collection(tab?: Parameters<typeof collection>[1]) { this.run = null; this.show(collection(this, tab)); }
  startRun(seed = Math.random().toString(36).slice(2, 8).toUpperCase(), hero = FIRST_HERO) {
    // A run you walk away from still pays for the stops you cleared.
    const old = this.savedRun();
    if (old) this.saveMeta(bank(this.meta, old));
    this.go(newRun(seed, hash(seed), this.meta.levels, hero, rank(this.meta, hero)));
  }
  startDuel() { this.go(newDuel((Math.random() * 2 ** 32) | 0)); }
  go(run: Run) {
    const s = run.screen, seen = witness(this.meta, this.run, run), first = !this.meta.runs;
    this.save(run);
    if (s.k === 'end' && run.mode === 'run') this.saveMeta(bank(seen, run)); else if (seen !== this.meta) this.saveMeta(seen);
    this.show(s.k === 'combat' ? new Battle(this, s.combat) : S.screenFor(this, run, first));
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
    this.header.hidden = !run;
    if (!run) return;
    const battle = this.view?.kind === 'combat', button = (label: string, onclick: () => void) => h('button', { 'data-nav': '', onclick }, label);
    this.header.replaceChildren(...[
      h('b', null, 'VESPERFALL'),
      h('span', null, run.mode === 'duel' ? 'I　/　THE SUNKEN NAVE' : `ACT ${ROMAN[run.act]} · STOP ${depth(run)}`),
      run.mode === 'duel' ? null : h('div#relics', null, battle ? null : h('strong', null, `${run.hp} / ${run.maxHp} HP`), battle ? null : h('strong.coins', null, `${run.gold} gold`), ...run.relics.map(relicIcon)),
      h('nav', null, button('Reactions', () => this.showReactions()), ...(run.mode === 'run' ? [button(`Deck · ${run.deck.length}`, () => this.showCards('Your deck', run.deck)), button('Relics', () => this.showRelics())] : []), button('Menu', () => this.showMenu())),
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
  private focusDefault() {
    const o = this.nav.options();
    if (!this.modal && this.view?.command) return;
    this.nav.focus(o.find(e => e.hasAttribute('data-first')) ?? o.find(e => e.classList.contains('primary')) ?? o[0]);
  }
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
    const c = this.run?.screen.k === 'combat' ? this.run.screen.combat : null, hero = HEROES[this.run?.hero ?? FIRST_HERO]!, own = this.run?.mode === 'duel' ? null : hero.rule;
    this.openModal(reactionGuide({
      met: this.run?.mode === 'run' ? this.run.elements.slice(0, this.run.shown) : null,
      own: own ? { hero: hero.name, name: own.name, text: own.text } : null,
      finisher: this.run?.mode === 'run' ? { name: hero.finisher.name, text: hero.finisher.text } : null,
      start: hero.elements.map(e => ELEMENTS[e]), hand: c?.handSize ?? PACE.hand, strict: this.run?.mode === 'duel',
      left: k => (c ? strength(c, k) : 1),
    }));
  }
  showCards(title: string, cards: CardInst[]) {
    const sorted = title === 'Your deck' ? [...cards].sort((a, b) => stats(a).element - stats(b).element || cardName(a).localeCompare(cardName(b))) : cards;
    this.openModal(h('div', null, h('h2', null, title), sorted.length ? h('div.grid', null, ...sorted.map(c => cardShown(c))) : h('p', null, 'Empty')));
  }
  showRelics() {
    const ids = this.run?.relics ?? [];
    this.openModal(h('div', null, h('h2', null, 'Relics'), ids.length ? h('div.relicList', null, ...ids.map(id => h('div', null, relicIcon(id), h('div', { html: `<b class="gold">${RELICS[id]!.name}</b><br>${RELICS[id]!.text}` })))) : h('p', null, 'You carry none yet.')));
  }
  /** Shows what a choice would change, and asks. */
  compare(question: string, detail: string, cards: HTMLElement[], yes: string, act: () => void) {
    this.openModal(h('div.compare', null, h('h2', null, question), h('div.beforeAfter', null, ...cards), h('p', null, detail),
      h('div.buttons', null, h('button.secondary', { 'data-nav': '', onclick: () => this.closeModal() }, 'Another card'), h('button.primary', { 'data-nav': '', 'data-first': '', onclick: () => { this.closeModal(true); act(); } }, yes))));
  }
  confirm(question: string, detail: string, yes: string, act: () => void) {
    this.openModal(h('div.confirm', null, h('h2', null, question), h('p', null, detail),
      h('button.primary', { 'data-nav': '', onclick: () => { this.closeModal(); act(); } }, yes),
      h('button.secondary', { 'data-nav': '', 'data-first': '', onclick: () => this.closeModal() }, 'Cancel')));
  }
  askSeed() {
    const input = h<HTMLInputElement>('input', { maxlength: 24, placeholder: 'Seed', 'aria-label': 'Seed', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } if (e.key === 'Escape') this.closeModal(); } });
    const go = () => { const v = input.value.trim().toUpperCase(); if (v) return this.startRun(v); note.textContent = 'Type a seed first, or take today’s run.'; sfx.deny(); input.focus(); };
    const note = h('p.warn', { role: 'status' }), day = new Date(), today = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    this.openModal(h('div.confirm', null, h('h2', null, 'Play a seed'), h('p', null, 'The same seed gives the same maps, enemies and rewards, as long as your unlocks and Lighthouse upgrades match. This ends any run in progress.'), input, note, h('button.primary', { 'data-nav': '', onclick: go }, 'Begin'),
      h('button.secondary', { 'data-nav': '', onclick: () => this.startRun(today) }, `Today’s run · ${today}`)));
    input.focus();
  }
  showMenu() {
    const run = this.run, at = this.menuOpen ? this.nav.options().indexOf(this.nav.current!) : -1;
    const level = (n: number) => (n ? '●'.repeat(n) + '○'.repeat(5 - n) : 'Off');
    const row = (label: string, value: string, change: () => void) => h('button.setting', { 'data-nav': '', onclick: () => { change(); saveSettings(); tuneSound(); sfx.pick(); this.showMenu(); } }, h('span', null, label), h('b', null, value));
    this.openModal(h('div.menu', null, h('h2', null, run ? 'Paused' : 'Settings'),
      row('Music', level(settings.music), () => (settings.music = (settings.music + 1) % 6)),
      row('Sound', level(settings.sound), () => (settings.sound = (settings.sound + 1) % 6)),
      row('Sea', level(settings.sea), () => (settings.sea = (settings.sea + 1) % 6)),
      row('Screen shake', settings.shake ? 'On' : 'Off', () => (settings.shake = !settings.shake)),
      row('Less motion', settings.calm ? 'On' : 'Off', () => (settings.calm = !settings.calm)),
      h('button.setting', { 'data-nav': '', onclick: () => void this.fullscreen() }, h('span', null, 'Fullscreen'), h('b', null, document.fullscreenElement ? 'On' : 'Off')),
      run?.mode === 'duel' ? h('button.secondary', { 'data-nav': '', onclick: () => this.startDuel() }, 'Restart duel') : null,
      run?.mode === 'run' && run.screen.k !== 'end' ? h('button.secondary', { 'data-nav': '', onclick: () => this.confirm('Abandon this run?', 'The run ends here. You keep the pearls it has earned.', 'Abandon run', () => this.go({ ...this.run!, screen: { k: 'end', won: false } })) }, 'Abandon run') : null,
      run ? h('button.primary', { 'data-nav': '', onclick: () => { this.closeModal(true); this.title(); } }, run.mode === 'run' ? 'Save and quit to title' : 'Quit to title') : null));
    this.menuOpen = true;
    if (this.device_ !== 'mouse') this.nav.focus(this.nav.options()[Math.max(0, at)]);
  }
}

export function relicIcon(id: string): HTMLElement {
  const r = RELICS[id]!, url = artUrl(`relics/${id}`);
  return h(`div.relic${url ? '.painted' : ''}`, { 'data-relic': id, title: `${r.name}: ${r.text}`, style: url ? `background-image:url('${url}')` : '' }, url ? null : r.name.split(' ').map(w => w[0]).join(''));
}
