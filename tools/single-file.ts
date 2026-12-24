// Packs dist/ into one HTML file that opens with a double click, like the prototype. Runs as part of `npm run build`.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

let html = readFileSync('dist/index.html', 'utf8');
const art: Record<string, string> = {};
const TYPES: Record<string, string> = { png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg' };
const data = (path: string) => `data:${TYPES[path.split('.').at(-1)!]};base64,${readFileSync(path).toString('base64')}`;
for (const f of readdirSync('dist/art', { recursive: true, withFileTypes: true }).filter(x => x.isFile())) {
  const path = `${f.parentPath}/${f.name}`.replaceAll('\\', '/'), id = path.split('dist/art/')[1]!;
  // SVG icons are already inside the script.
  if (!/^icons\/.*\.svg$/.test(id)) art[id] = data(path);
}
for (const f of readdirSync('dist/sound')) art[`sound/${f}`] = data(`dist/sound/${f}`);
let script = '';
// Function replacements, so a "$&" inside the bundle is never treated as a pattern.
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, f: string) => { script = readFileSync(`dist/${f}`, 'utf8'); return ''; })
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, f: string) => `<style>${readFileSync(`dist/${f}`, 'utf8').replace(/url\((?:\.\/)?([\w.-]+\.(?:woff2|png|webp|svg))\)/g, (_, name: string) => `url(${data(`dist/assets/${name}`)})`)}</style>`);
if (!script || !html.includes('<style>')) throw new Error('Could not find the bundled script or styles in dist/index.html');
const safe = (s: string) => s.replaceAll('</script', '<\\/script');
html = html.replace('</body>', () => `<script>window.__ART__=${JSON.stringify(art)}</script><script type="module">${safe(script)}</script></body>`);
writeFileSync('dist/Vesperfall.html', html);
console.log(`dist/Vesperfall.html ${(statSync('dist/Vesperfall.html').size / 1e6).toFixed(1)} MB`);
