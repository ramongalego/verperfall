import { expect, test, vi } from 'vitest';
import { CARD_LIST, onSelf, stats } from '../src/content/cards.ts';
import { cardFace, cardModel, sizeOf } from '../src/ui/card.ts';

// Art addresses look for pictures packed into the page.
vi.stubGlobal('window', {});

test('the illustrated layout prints every rule its icons leave out', () => {
  for (const c of CARD_LIST) for (const up of [false, true]) {
    const face = { id: c.id, up }, m = cardModel(face), html = cardFace(face, 'illustrated'), seen = html.replace(/<\/?b>/g, '').replace(/<[^>]*>/g, '|');
    expect(m.stats.length + m.extra.length, c.id).toBeGreaterThan(0);
    // Every line is either said by an icon or printed. A long one may be cut in two after a colon.
    const said = m.stats.map(x => (x.icon === 'attack' ? `${x.value} damage` : `+${x.value} Block`));
    for (const line of m.lines.filter(t => !said.includes(t))) for (const part of [line, line.split(/(?<=:) /)].flat().slice(seen.includes(line) ? 0 : 1)) expect(seen, c.id).toContain(part);
    // Four lines would leave no room for the picture.
    expect(m.extra.length + (m.stats.length ? 1 : 0), c.id).toBeLessThan(4);
  }
});

test('every name and line fits across its card', () => {
  for (const c of CARD_LIST) for (const up of [false, true]) {
    const m = cardModel({ id: c.id, up });
    expect(sizeOf(m.name, 'name'), m.name).toBeLessThan(3);
    for (const line of m.extra) expect(sizeOf(line, 'line'), `${m.name}: ${line}`).toBeLessThan(2);
  }
  expect(sizeOf('A line that no card could ever hold in one row', 'line')).toBe(2);
});

test('plain cards stay quiet, special ones do not', () => {
  const extra = (id: string) => cardModel({ id, up: false }).extra;
  expect(extra('tidal-fist')).toEqual([]);
  expect(extra('undertow')).toEqual([`+${stats({ id: 'undertow', up: false }).perReaction} per reaction`]);
  expect(extra('shackle-swing')).toEqual(['Hits all', 'Break 1 link']);
});

test('a card is aimed at an enemy only if it does something to one', () => {
  const free = CARD_LIST.filter(c => onSelf(stats({ id: c.id, up: false }))).map(c => c.id);
  expect(free).toEqual(expect.arrayContaining(['cairn', 'mirror-ice', 'feather-fall', 'overcharge', 'second-wind', 'open-road', 'grit']));
  // A small hit, damage equal to your Block, or a freeze all need an enemy.
  for (const id of ['water-veil', 'rock-wall', 'glacier-slam', 'absolute-zero', 'tidal-fist']) expect(free, id).not.toContain(id);
  for (const id of free) expect(onSelf(stats({ id, up: true })), `${id}+`).toBe(true);
});
