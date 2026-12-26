import { expect, test, vi } from 'vitest';
import { CARD_LIST, stats } from '../src/content/cards.ts';
import { cardFace, cardModel } from '../src/ui/card.ts';

// Art addresses look for pictures packed into the page.
vi.stubGlobal('window', {});

test('the illustrated layout prints every rule its icons leave out', () => {
  for (const c of CARD_LIST) for (const up of [false, true]) {
    const face = { id: c.id, up }, m = cardModel(face), html = cardFace(face, 'illustrated'), seen = html.replace(/<[^>]*>/g, '|');
    expect(m.stats.length + m.extra.length, c.id).toBeGreaterThan(0);
    // Every line is either said by an icon or printed. A long one may be cut in two after a colon.
    const said = m.stats.map(x => (x.icon === 'attack' ? `${x.value} damage` : `+${x.value} Block`));
    for (const line of m.lines.filter(t => !said.includes(t))) for (const part of [line, line.split(/(?<=:) /)].flat().slice(seen.includes(line) ? 0 : 1)) expect(seen, c.id).toContain(part);
    // Four lines would leave no room for the picture.
    expect(m.extra.length + (m.stats.length ? 1 : 0), c.id).toBeLessThan(4);
  }
});

test('plain cards stay quiet, special ones do not', () => {
  const extra = (id: string) => cardModel({ id, up: false }).extra;
  expect(extra('tidal-fist')).toEqual([]);
  expect(extra('undertow')).toEqual([`+${stats({ id: 'undertow', up: false }).perReaction} per reaction`]);
  expect(extra('shackle-swing')).toEqual(['Hits all', 'Break 1 link']);
});
