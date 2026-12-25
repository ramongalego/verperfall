import { files } from 'virtual:art-files';
import type { AssetId } from '../art/manifest.ts';
import { lookOf } from '../art/settings.ts';

/** Asset id -> file. If an image exists in two formats, the first of these wins. */
const ORDER = ['svg', 'webp', 'png'];
const known = new Map<string, string>();
for (const type of ORDER) for (const f of files) if (f.endsWith(`.${type}`)) { const id = f.slice(0, -type.length - 1); if (!known.has(id)) known.set(id, f); }

export const hasArt = (id: AssetId) => known.has(id);
/** Null when there is no file yet. Callers show a stand-in. */
export function artUrl(id: AssetId): string | null {
  const file = known.get(id);
  return file ? window.__ART__?.[file] ?? `${import.meta.env.BASE_URL}art/${file}` : null;
}

/** Whose pictures a fighter uses: its own, or those of the enemy it is a shade of (`shade` in fighters.json). */
export function artOf(id: string): string {
  const { shade } = lookOf(id);
  return shade && !hasArt(`fighters/${id}/idle` as AssetId) ? shade : id;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
/** Resolves to null when the file is missing or broken. */
export function loadImage(id: AssetId): Promise<HTMLImageElement | null> {
  let p = images.get(id);
  if (!p) {
    const url = artUrl(id), im = new Image();
    if (url) im.src = url;
    images.set(id, (p = url ? im.decode().then(() => im, () => { console.warn(`Could not read public/art/${known.get(id)}`); return null; }) : Promise.resolve(null)));
  }
  return p;
}
/** Makes every ui/ image available to the stylesheets: ui/panel becomes var(--art-panel). */
export function shareArt() {
  for (const id of known.keys()) if (id.startsWith('ui/')) document.documentElement.style.setProperty(`--art-${id.slice(3)}`, `url("${artUrl(id as AssetId)}")`);
}
