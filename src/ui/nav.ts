/** Moves the highlight to the nearest button in a direction. Works for any layout. */
export class Nav {
  current: HTMLElement | null = null;
  private roots: () => HTMLElement[];
  constructor(roots: () => HTMLElement[]) { this.roots = roots; }

  options() {
    return this.roots().flatMap(r => [...r.querySelectorAll<HTMLElement>('[data-nav]')]).filter(e => !(e as HTMLButtonElement).disabled && e.getClientRects().length);
  }
  focus(el: HTMLElement | null | undefined) {
    this.clear();
    if (!el) return;
    this.current = el;
    el.classList.add('nav-on');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    el.dispatchEvent(new CustomEvent('nav', { bubbles: true }));
  }
  clear() { this.current?.classList.remove('nav-on'); this.current = null; }
  /** Returns false if there was nowhere to go. */
  move(dir: 'left' | 'right' | 'up' | 'down'): boolean {
    const all = this.options();
    if (!this.current?.isConnected) { this.focus(all[0]); return !!all.length; }
    const a = this.current.getBoundingClientRect(), side = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
    let best: HTMLElement | null = null, score = Infinity;
    for (const el of all) {
      if (el === this.current) continue;
      const b = el.getBoundingClientRect(), dx = b.x + b.width / 2 - a.x - a.width / 2, dy = b.y + b.height / 2 - a.y - a.height / 2;
      const along = (side ? dx : dy) * sign, across = Math.abs(side ? dy : dx);
      const overlap = side ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);
      if (along <= 4 || (overlap <= 0 && across > along * 2.5)) continue;
      const s = along + across * (overlap > 0 ? 0.4 : 2);
      if (s < score) { score = s; best = el; }
    }
    if (best) this.focus(best);
    return !!best;
  }
}
