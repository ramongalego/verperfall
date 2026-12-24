export interface Settings { music: number; sound: number; sea: number; shake: boolean; calm: boolean }

const KEY = 'saltwake.settings';
const system = matchMedia('(prefers-reduced-motion: reduce)');
export const settings: Settings = { music: 3, sound: 3, sea: 2, shake: true, calm: system.matches };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* keep defaults */ }

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private window */ }
}
/** Less motion, from the system or the game's own setting. */
export const calm = () => settings.calm || system.matches;
