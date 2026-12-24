import type { Rng } from './types.ts';

/** mulberry32. The state is one number, so it saves with the run. */
export function rand(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) | 0;
  let t = Math.imul(r.s ^ (r.s >>> 15), 1 | r.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (r: Rng, n: number) => Math.floor(rand(r) * n);
export const pick = <T>(r: Rng, list: readonly T[]): T => list[int(r, list.length)]!;

/** Fisher-Yates, in place, in the same order as the prototype. */
export function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(r, i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
export const sample = <T>(r: Rng, list: readonly T[], n: number): T[] => shuffle(r, [...list]).slice(0, n);

/** Turns a typed seed into a number. */
export function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h | 0;
}
