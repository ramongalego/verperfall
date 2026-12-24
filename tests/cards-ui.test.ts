import { expect, test, vi } from 'vitest';
import { CARD_LIST, stats } from '../src/content/cards.ts';
import { cardFace, cardModel } from '../src/ui/card.ts';

// Art addresses look for pictures packed into the page.
vi.stubGlobal('window', {});

test('the illustrated layout prints every rule its icons leave out', () => {
  for (const c of CARD_LIST) for (const up of [false, true]) {
    const face = { id: c.id, up }, m = cardModel(face), html = cardFace(face, 'illustrated');
    expect(m.stats.length + m.extra.length, c.id).toBeGreaterThan(0);
    // Each line is either said by an icon or printed.
    expect(m.lines.length, c.id).toBe(m.stats.length + m.extra.length);
    for (const line of m.extra) expect(html, c.id).toContain(`<span>${line}</span>`);
  }
});

test('plain cards stay quiet, special ones do not', () => {
  const extra = (id: string) => cardModel({ id, up: false }).extra;
  expect(extra('tidal-fist')).toEqual([]);
  expect(extra('undertow')).toEqual([`+${stats({ id: 'undertow', up: false }).perReaction} per reaction`]);
  expect(extra('shackle-swing')).toEqual(['Hits all', '+1 Momentum']);
});
