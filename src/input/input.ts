export type Command = 'left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'keep' | 'guide' | 'aim' | 'finish' | 'end' | 'menu';
export type Device = 'mouse' | 'key' | 'pad';

const KEYS: Record<string, Command> = {
  arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down', a: 'left', d: 'right', w: 'up', s: 'down',
  z: 'ok', ' ': 'ok', x: 'back', i: 'back', h: 'keep', r: 'guide', q: 'aim', c: 'finish', enter: 'end', escape: 'menu',
};
const DIRECTIONS = ['left', 'right', 'up', 'down'];

export interface InputTarget { command(c: Command, device: Device): void; device(d: Device): void; fullscreen(): void }

/** Turns keyboard, controller and pointer activity into the same few commands. */
export function listen(target: InputTarget) {
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).matches?.('input, textarea, select')) return;
    const key = e.key.toLowerCase(), c = KEYS[key];
    if (key === 'f' && !e.repeat) return target.fullscreen();
    if (!c) return;
    e.preventDefault();
    if (e.repeat && !DIRECTIONS.includes(c)) return;
    target.command(c, 'key');
  });
  const mouse = () => target.device('mouse');
  document.addEventListener('pointermove', e => { if (e.movementX || e.movementY) mouse(); }, true);
  document.addEventListener('pointerdown', mouse, true);

  let index: number | null = null, held: Partial<Record<Command, boolean>> = {}, repeatAt = 0;
  const poll = (now: number) => {
    requestAnimationFrame(poll);
    const p = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (!p) { if (index !== null) { index = null; held = {}; mouse(); } return; }
    if (p.index !== index) { index = p.index; target.device('pad'); }
    const b = (i: number) => !!p.buttons[i]?.pressed, [x = 0, y = 0] = p.axes;
    const now_: Record<Command, boolean> = {
      keep: b(2), back: b(1), guide: b(3), aim: b(4), finish: b(6) || b(7), menu: b(9), end: b(5), ok: b(0),
      left: b(14) || x < -0.6, right: b(15) || x > 0.6, up: b(12) || y < -0.6, down: b(13) || y > 0.6,
    };
    for (const c of Object.keys(now_) as Command[]) {
      if (now_[c] && (!held[c] || (DIRECTIONS.includes(c) && now >= repeatAt))) {
        repeatAt = now + (held[c] ? 168 : 390);
        target.command(c, 'pad');
        break;
      }
    }
    held = now_;
  };
  requestAnimationFrame(poll);
}
