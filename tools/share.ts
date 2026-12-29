// Draws the picture that links to the website show in chats and social networks, those of the stories in the blog, and
// the icon for home screens: node tools/share.ts, after a change of the logo, the film or the colors, and for new stories.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';

import { THEMES } from '@geeth.io/theme';

import { themeTokens } from '../node_modules/@geeth.io/theme/js/color.js';
import { startBrowser } from '../test/browser.ts';
import { readPosts } from './posts.ts';

const root = join(import.meta.dirname, '..');
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8');
const mark = read('public', 'favicon.svg');
const fonts = [['Stadium', 'big-shoulders'], ['Canal', 'hanken-grotesk']].map(([name, file]) => {
  const bytes = readFileSync(join(root, 'node_modules/@geeth.io/theme/fonts', file!, 'files', `${file}-latin-wght-normal.woff2`));
  return `@font-face { font-family: 'Geeth ${name}'; font-weight: 100 900; src: url(data:font/woff2;base64,${bytes.toString('base64')}); }`;
}).join('\n');
const tokens = Object.entries(themeTokens(THEMES.find((one) => one.id === 'kickblock')!, 'light')).map(([key, value]) => `${key}: ${value}`).join('; ');
// The film as one script: the same shapes, and the same way to draw them.
const film = [read('src/app/film/shapes.ts'), read('src/app/film/stage.ts')]
  .map((one) => stripTypeScriptTypes(one).replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');

const picture = (shape: string, field: string, side: number, text: string, closer = 0) => `<!doctype html><html data-theme="kickblock" data-mode="light"><meta charset="utf-8">
<style>${fonts} :root { ${tokens}; color-scheme: light; } ${read('src/styles.css')}
  body, section { width: 1200px; height: 630px; overflow: hidden; position: relative; }
  canvas { position: absolute; inset: ${-closer}%; width: ${100 + 2 * closer}%; height: ${100 + 2 * closer}%; }
  main { position: absolute; left: 64px; top: 56px; width: 640px; }
  .name { display: flex; align-items: center; gap: 18px; font: 850 52px/1 var(--head); }
  .name svg { width: 68px; height: 68px; }
  h1 { margin: 66px 0 26px; font-size: 112px; }
  p { font-size: 29px; line-height: 1.35; }
</style><section class="${field}"><canvas></canvas><main>${text}</main></section>
<script type="module">${film}
  const part = document.querySelector('section'), paint = new OffscreenCanvas(1, 1).getContext('2d'), colors = new Float32Array(12);
  const probe = part.appendChild(document.createElement('i'));
  for (let i = 0; i < 4; i++) {
    probe.style.color = 'var(--tile-' + i + ')';
    paint.fillStyle = getComputedStyle(probe).color;
    paint.fillRect(0, 0, 1, 1);
    paint.getImageData(0, 0, 1, 1).data.subarray(0, 3).forEach((value, n) => (colors[i * 3 + n] = value / 255));
  }
  const stage = new Stage(document.querySelector('canvas')), scene = { shape: '${shape}', side: ${side}, colors };
  const play = () => { stage.draw({ from: scene, to: scene, way: 0, turn: 0, tilt: 0, time: 0 }); window.drawn = true; requestAnimationFrame(play); };
  play();
</script></html>`;
const words = `<div class="name">${mark} geethdb</div><h1>One database for every way you ask</h1><p>SQL, documents, vectors, big jobs and search</p>`;
// Home screens round the corners themselves.
const icon = `<!doctype html><style>body { margin: 0; } svg { display: block; width: 180px; }</style><main>${mark.replace(' rx="7"', '')}</main><script>window.drawn = true</script>`;

mkdirSync(join(root, 'public', 'pictures', 'blog'), { recursive: true });
const browser = await startBrowser();
const page = await browser.page();
for (const [html, width, height, format, file] of [
  [picture('drum', 'hot', 0.52, words), 1200, 630, 'jpeg', 'pictures/share.jpg'],
  ...readPosts().map(({ name, about }) => [picture(about.shape, about.field, 0, '', about.shape === 'table' || about.shape === 'documents' ? 26 : 12), 1200, 630, 'jpeg', `pictures/blog/${name}.jpg`] as const),
  [icon, 180, 180, 'png', 'touch-icon.png'],
] as const) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url: 'about:blank' });
  await page.until(`document.readyState === 'complete' && !window.drawn`, 'an empty page');
  const { frameTree } = await page.send('Page.getFrameTree');
  await page.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
  await page.until('window.drawn', file);
  await page.eval('document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 300))).then(() => 1)');
  const { data } = await page.send('Page.captureScreenshot', { format, ...(format === 'jpeg' && { quality: 84 }) });
  writeFileSync(join(root, 'public', file), Buffer.from(data, 'base64'));
}
if (page.problems.length) throw new Error(page.problems.join('\n'));
await browser.stop();
