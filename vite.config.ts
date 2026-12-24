import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Tells the game which art files exist, so missing ones get a stand-in instead of a failed request. */
function artFiles(): Plugin {
  const id = 'virtual:art-files', dir = new URL('./public/art/', import.meta.url);
  const list = () => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && /\.(svg|webp|png)$/.test(f.name))
    .map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('/public/art/')[1]!).sort();
  return {
    name: 'art-files',
    resolveId: s => (s === id ? `\0${id}` : undefined),
    load(s) {
      if (s !== `\0${id}`) return undefined;
      const files = list(), icons = Object.fromEntries(files.filter(f => /^icons\/[^/]+\.svg$/.test(f)).map(f => [f.slice(6, -4), readFileSync(new URL(f, dir), 'utf8')]));
      return `export const files = ${JSON.stringify(files)}; export const icons = ${JSON.stringify(icons)};`;
    },
    configureServer(server) {
      const changed = (file: string) => {
        if (!file.replaceAll('\\', '/').includes('/public/art/')) return;
        const mod = server.moduleGraph.getModuleById(`\0${id}`);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', changed).on('unlink', changed).on('change', changed);
    },
  };
}

/** JSON with short entries on one line, so saved settings stay easy to read and compare. */
function tidy(v: unknown, depth = 0): string {
  if (typeof v !== 'object' || v === null) return JSON.stringify(v);
  const list = Array.isArray(v), entries = Object.entries(v), key = (k: string) => (list ? '' : `${JSON.stringify(k)}: `);
  const one = !entries.length ? (list ? '[]' : '{}') : list ? `[${entries.map(([, x]) => tidy(x, 99)).join(', ')}]` : `{ ${entries.map(([k, x]) => key(k) + tidy(x, 99)).join(', ')} }`;
  if (depth === 99 || (depth > 0 && one.length < 150)) return one;
  const pad = '  '.repeat(depth + 1);
  return `${list ? '[' : '{'}\n${entries.map(([k, x]) => pad + key(k) + tidy(x, depth + 1)).join(',\n')}\n${'  '.repeat(depth)}${list ? ']' : '}'}`;
}

/** Development only: lets the art playground (/art.html) save its settings back to src/art/settings/. */
function artSettings(): Plugin {
  const names = ['fighters', 'scenes', 'effects', 'timing', 'battlefield', 'interface'], saved = new Map<string, number>();
  return {
    name: 'art-settings', apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__art', (req, res) => {
        const name = (req.url ?? '').replace(/^\//, ''), done = (code: number, text: string) => { res.statusCode = code; res.end(text); };
        // Only our own page may write, and only these files.
        if (req.method !== 'POST' || !names.includes(name)) return done(404, 'Unknown settings file');
        if (req.headers.origin !== `http://${req.headers.host}` || req.headers['content-type'] !== 'application/json') return done(403, 'Not allowed');
        let body = '';
        req.on('data', d => (body += d)).on('end', () => {
          try {
            const text = `${tidy(JSON.parse(body))}\n`;
            saved.set(`${name}.json`, Date.now());
            writeFileSync(new URL(`./src/art/settings/${name}.json`, import.meta.url), text);
            done(200, 'Saved');
          } catch (e) { done(400, String(e)); }
        });
      });
    },
    // The page that saved already has the new values, so it does not need to reload.
    handleHotUpdate: ({ file }) => (Date.now() - (saved.get(file.split('/').at(-1)!) ?? 0) < 3000 && file.includes('/art/settings/') ? [] : undefined),
  };
}

export default defineConfig({
  base: './',
  plugins: [artFiles(), artSettings()],
  server: { port: 5190, strictPort: true },
  build: { assetsInlineLimit: 0 },
});
