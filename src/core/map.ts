import { int, pick, rand } from './rng.ts';
import type { Rng } from './types.ts';

export type NodeType = 'fight' | 'elite' | 'rest' | 'event' | 'shop' | 'boss';
export interface MapNode { row: number; col: number; type: NodeType; /** Columns reachable in the next row. */ next: number[]; /** The act's tide is in here: see content/tides.ts. */ tide?: boolean }
export const ROWS = 8; // plus the boss
export const COLS = 5;
const PATHS = 6;
/** The share of fights that stand in the tide. It comes in from the fourth stop on: there is enough to learn before that. */
export const FLOODED = 0.45, HIGH = 3;

export const nodeAt = (map: MapNode[][], row: number, col: number) => map[row]?.find(n => n.col === col);
const parents = (map: MapNode[][], n: MapNode) => (map[n.row - 1] ?? []).filter(p => p.next.includes(n.col));

/** Paths from the first row to the last that never cross. */
function lay(rng: Rng): MapNode[][] {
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
  // Every stop with one way on gets a second one, if a neighbour is close enough and no path is in between.
  map.slice(0, ROWS - 1).forEach((row, at) => {
    row.sort((a, b) => a.col - b.col);
    for (const n of row) {
      const most = Math.min(COLS, ...row.filter(o => o.col > n.col).flatMap(o => o.next)), least = Math.max(-1, ...row.filter(o => o.col < n.col).flatMap(o => o.next));
      const free = map[at + 1]!.map(o => o.col).filter(c => Math.abs(c - n.col) < 2 && c >= least && c <= most && !n.next.includes(c));
      if (n.next.length < 2 && free.length) n.next.push(pick(rng, free));
      n.next.sort((a, b) => a - b);
    }
  });
  map[ROWS - 1]!.sort((a, b) => a.col - b.col);
  return map;
}
/** Every start leads to a choice within two steps. */
const open = (map: MapNode[][]) => map[0]!.every(n => n.next.length > 1 || nodeAt(map, 1, n.next[0]!)!.next.length > 1);

/** First row is always fights, last row always rest, then the boss. `tides` floods some of the fights. */
export function makeMap(rng: Rng, tides = false): MapNode[][] {
  let map = lay(rng);
  while (!open(map)) map = lay(rng);

  for (const n of map.flat()) {
    if (n.row === 0) continue;
    if (n.row === ROWS - 1) { n.type = 'rest'; continue; }
    const before = parents(map, n).map(p => p.type), roll = rand(rng);
    const type: NodeType = roll < 0.46 ? 'fight' : roll < 0.68 ? 'event' : roll < 0.78 ? 'shop' : roll < 0.9 ? 'elite' : 'rest';
    const early = n.row < 3 && (type === 'elite' || type === 'rest' || type === 'shop');
    const late = n.row === ROWS - 2 && type === 'rest';
    n.type = early || late || (type !== 'fight' && before.includes(type)) ? 'fight' : type;
  }
  const after = (n: MapNode) => n.next.map(c => nodeAt(map, n.row + 1, c)!);
  const ahead = (n: MapNode, last: number): MapNode[] => n.row >= last ? [] : after(n).flatMap(c => [c, ...ahead(c, last)]);
  /** Makes sure that from every stop in a row, some way on passes a stop of this type. */
  const promise = (type: NodeType, row: number, first: number, last: number) => {
    for (const n of map[row]!) {
      const way = ahead(n, last);
      if (way.some(x => x.type === type)) continue;
      const free = way.filter(x => x.row >= first && !['rest', 'shop'].includes(x.type) && ![...parents(map, x), ...after(x)].some(o => o.type === type)), fights = free.filter(x => x.type === 'fight');
      if (free.length) pick(rng, fights.length ? fights : free).type = type;
    }
  };
  promise('rest', 2, 3, 5);
  // A merchant in the second half, when there is gold to spend.
  promise('shop', 2, 4, ROWS - 2);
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
  if (tides) for (const n of map.flat()) if (n.row >= HIGH && n.type === 'fight' && rand(rng) < FLOODED) n.tide = true;
  map.push([{ row: ROWS, col: 2, type: 'boss', next: [] }]);
  return map;
}
