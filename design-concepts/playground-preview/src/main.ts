// Preview entry: mounts the Test pyramid scene with system-design-learn's playground engine (imported read-only via
// the `@pg` alias in vite.config.mjs). Rebuild: npx vite build --config design-concepts/playground-preview/vite.config.mjs
import '@pg/playground.css';
import { mountPlayground } from '@pg/engine/stage';
import script from './test-pyramid';

mountPlayground(document.querySelector<HTMLElement>('.pg')!, script);

// theme switch: the engine re-reads its canvas colours when data-theme changes
const btn = document.querySelector<HTMLButtonElement>('#theme')!;
const sync = () => (btn.textContent = document.documentElement.dataset.theme === 'light' ? 'Dark theme' : 'Light theme');
btn.addEventListener('click', () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  sync();
});
sync();
