// Draws the picture that links to the website show in chats and social networks, and the icon for home screens:
// node tools/share.ts, after a change of the logo, the name or the picture of the first page.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { startBrowser } from '../test/browser.ts';

const root = join(import.meta.dirname, '..');
const open = (type: string, ...path: string[]) => `data:${type};base64,${readFileSync(join(root, ...path)).toString('base64')}`;
const font = open('font/woff2', 'node_modules/@geeth.io/theme/fonts/b612/files/b612-latin-wght-bold.woff2');
const mark = readFileSync(join(root, 'public', 'favicon.svg'), 'utf8');

const picture = `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: Head; font-weight: 700; src: url(${font}); }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; color: #fcfefd; font: 700 82px/1.08 Head; letter-spacing: -0.02em;
    background: url(${open('image/webp', 'public', 'pictures', 'hero.webp')}) 100% 40% / 1240px auto; }
  main { position: absolute; left: 72px; top: 64px; }
  .name { display: flex; align-items: center; gap: 20px; font-size: 44px; }
  .name svg { width: 72px; }
  p { margin: 62px 0 0; width: 760px; }
  small { display: block; margin-top: 34px; font-size: 30px; line-height: 1.35; letter-spacing: 0; color: #cfe6ee; }
</style><main><div class="name">${mark} geethdb</div><p>One database for every way you ask</p><small>SQL, documents, vectors, big jobs and search</small></main>`;
// Home screens round the corners themselves.
const icon = `<!doctype html><style>body { margin: 0; } svg { display: block; width: 180px; }</style><main>${mark.replace(' rx="7"', '')}</main>`;

const browser = await startBrowser();
const page = await browser.page();
for (const [html, width, height, format, file] of [
  [picture, 1200, 630, 'jpeg', 'pictures/share.jpg'],
  [icon, 180, 180, 'png', 'touch-icon.png'],
] as const) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await page.send('Page.getFrameTree');
  await page.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
  await page.eval('document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))).then(() => 1)');
  const { data } = await page.send('Page.captureScreenshot', { format, ...(format === 'jpeg' && { quality: 86 }) });
  writeFileSync(join(root, 'public', file), Buffer.from(data, 'base64'));
}
await browser.stop();
