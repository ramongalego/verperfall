import { int, pick, rand } from './rng.ts';
import type { Rng } from './types.ts';

export type NodeType = 'fight' | 'elite' | 'rest' | 'event' | 'shop' | 'boss';
export interface MapNode { row: number; col: number; type: NodeType; /** Columns reachable in the next row. */ next: number[] }
export const ROWS = 8; // plus the boss
export const COLS = 5;
const PATHS = 4;

export const nodeAt = (map: MapNode[][], row: number, col: number) => map[row]?.find(n => n.col === col);
const parents = (map: MapNode[][], n: MapNode) => (map[n.row - 1] ?? []).filter(p => p.next.includes(n.col));

/** Branching paths that never cross. First row is always fights, last row always rest, then the boss. */
export function makeMap(rng: Rng): MapNode[][] {
  const map: MapNode[][] = Array.from({ length: ROWS }, () => []);
  const node = (row: number, col: number) => {
    let n = nodeAt(map, row, col);
    if (!n) map[row]!.push((n = { row, col, type: 'fight', next: [] }));
    return n;
  };
  for (let p = 0; p < PATHS; p++) {
    let col = p === 0 ? 0 : p === 1 ? COLS - 1 : int(rng, COLS);
    for (let row = 0; row < ROWS - 1; row++) {
      const from = node(row, col);
      const options = [col - 1, col, col + 1].filter(c => c >= 0 && c < COLS && !(c !== col && nodeAt(map, row, c)?.next.includes(col)));
      const to = pick(rng, options);
      if (!from.next.includes(to)) from.next.push(to);
      node(row + 1, to);
      col = to;
    }
  }
  for (const row of map) { row.sort((a, b) => a.col - b.col); row.forEach(n => n.next.sort((a, b) => a - b)); }

  for (const n of map.flat()) {
    if (n.row === 0) continue;
    if (n.row === ROWS - 1) { n.type = 'rest'; continue; }
    const before = parents(map, n).map(p => p.type), roll = rand(rng);
    const type: NodeType = roll < 0.46 ? 'fight' : roll < 0.68 ? 'event' : roll < 0.78 ? 'shop' : roll < 0.9 ? 'elite' : 'rest';
    const early = n.row < 3 && (type === 'elite' || type === 'rest' || type === 'shop');
    const late = n.row === ROWS - 2 && type === 'rest';
    n.type = early || late || (type !== 'fight' && before.includes(type)) ? 'fight' : type;
  }
  // Whichever third stop a player takes, some way on from it passes a rest before the last one.
  const after = (n: MapNode) => n.next.map(c => nodeAt(map, n.row + 1, c)!);
  const ahead = (n: MapNode): MapNode[] => n.row > 4 ? [] : after(n).flatMap(c => [c, ...ahead(c)]);
  for (const n of map[2]!) {
    const way = ahead(n);
    if (way.some(x => x.type === 'rest')) continue;
    const free = way.filter(x => ![...parents(map, x), ...after(x)].some(o => o.type === 'rest')), fights = free.filter(x => x.type === 'fight');
    pick(rng, fights.length ? fights : free).type = 'rest';
  }
  // Every map offers at least one elite, one merchant and two events.
  const force = (type: NodeType, rows: number[], count: number) => {
    for (let have = map.flat().filter(n => n.type === type).length; have < count; have++) {
      // It takes the place of a fight, or of a third event when no fight is free.
      const spare = map.flat().filter(n => n.type === 'event').length > 2;
      const all = map.flat().filter(n => rows.includes(n.row) && (n.type === 'fight' || (spare && n.type === 'event'))
        && !parents(map, n).some(p => p.type === type) && !(map[n.row + 1] ?? []).some(c => n.next.includes(c.col) && c.type === type));
      if (!all.length) return;
      const fights = all.filter(n => n.type === 'fight');
      pick(rng, fights.length ? fights : all).type = type;
    }
  };
  force('elite', [3, 4, 5], 1);
  force('elite', [6], 1);
  force('shop', [3, 4, 5, 6], 1);
  force('event', [1, 2, 4, 5], 2);
  map[ROWS - 1]!.forEach(n => (n.next = [2]));
  map.push([{ row: ROWS, col: 2, type: 'boss', next: [] }]);
  return map;
}
