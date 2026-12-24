import './ui/styles/index.css';
import { App } from './app.ts';
import { listen } from './input/input.ts';

const app = new App(document.querySelector('main')!);
listen({ command: (c, d) => app.command(c, d), device: d => app.device(d), fullscreen: () => void app.fullscreen() });
app.title();
if (import.meta.env.DEV) Object.assign(window, { app });
