// Looks at the finished website the way GitHub Pages serves it: npm run build && npm test
// PICTURES=folder saves pictures of the pages.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { PALETTES, THEMES } from '@geeth.io/theme';

import { lookTokens, themeTokens } from '../node_modules/@geeth.io/theme/js/color.js';
import { find } from '../src/app/find.ts';
import type { Part } from '../src/app/find.ts';
import { COUNT, NUMBERS, SHAPES, VIEWS } from '../src/app/film/shapes.ts';
import { FOUND } from '../src/app/guides/found.ts';
import { highlight } from '../src/app/highlight.ts';
import { POSTS } from '../src/app/posts/made/index.ts';
import { systemOf } from '../src/app/release.ts';
import { convert, partsOf } from '../tools/markdown.ts';
import { BROWSER, startBrowser } from './browser.ts';

const site = join(import.meta.dirname, '..', 'dist', 'website', 'browser');
// The folder in which the website will be, such as /geethdb.com/. tools/online.ts sets it.
const base = /<base href="([^"]+)"/.exec(readFileSync(join(site, 'index.html'), 'utf8'))![1]!;
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.xml': 'text/xml', '.md': 'text/markdown', '.woff': 'font/woff', '.woff2': 'font/woff2',
};
const pages = readdirSync(site, { recursive: true, encoding: 'utf8' })
  .filter((file) => /(^|[\\/])index\.html$/.test(file) && !file.startsWith('404'))
  .map((file) => file.replaceAll('\\', '/').replace(/\/?index\.html$/, ''));

/** `wait` is how many milliseconds later the program of the page arrives, as on a slow line. */
function serve(wait = 0): Promise<[Server, string]> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://x').pathname);
    let file = path.startsWith(base) ? join(site, path.slice(base.length)) : join(site, 'nowhere');
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) return void response.writeHead(301, { location: `${path}/` }).end();
      file = join(file, 'index.html');
    }
    const isThere = existsSync(file);
    if (!isThere) file = join(site, '404', 'index.html');
    const answer = () => response.writeHead(isThere ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(readFileSync(file));
    if (wait && /(main|chunk)-[^/]*\.js$/.test(path)) setTimeout(answer, wait);
    else answer();
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve([server, `http://127.0.0.1:${(server.address() as AddressInfo).port}${base}`])),
  );
}

test('every link inside of the website leads somewhere', () => {
  let count = 0;
  for (const page of pages) {
    const html = readFileSync(join(site, page, 'index.html'), 'utf8');
    for (const [, address] of html.matchAll(/<a [^>]*?href="([^"]+)"/g)) {
      if (/^https:/.test(address!)) continue;
      const { pathname, hash } = new URL(address!, `http://x${base}`);
      assert.ok(pathname.startsWith(base) || pathname + '/' === base, `${page} links to ${address}`);
      const file = join(site, pathname.slice(base.length));
      const target = existsSync(file) && statSync(file).isFile() ? file : join(file, 'index.html');
      assert.ok(existsSync(target), `${page} links to ${address}`);
      assert.ok(target === file || pathname.endsWith('/'), `${page} links to ${address}, which GitHub sends on to another address`);
      if (hash) assert.ok(readFileSync(target, 'utf8').includes(`id="${hash.slice(1)}"`), `${page} links to ${address}`);
      count++;
    }
  }
  assert.ok(count > 500, `only ${count} links`);
});

test('search engines find every page, and each has a title and an address of its own', () => {
  const root = /data-site="([^"]+)"/.exec(readFileSync(join(site, 'index.html'), 'utf8'))![1]!;
  assert.ok(root.startsWith('https://') && root.endsWith(base), root);
  const seen = new Set<string>();
  for (const page of pages) {
    const [head] = readFileSync(join(site, page, 'index.html'), 'utf8').split('</head>') as [string];
    const all = (pattern: RegExp) => [...head.matchAll(pattern)].map((match) => match[1]!);
    const address = root + (page && `${page}/`);
    assert.deepEqual(all(/<link rel="canonical" href="([^"]*)"/g), [address]);
    assert.deepEqual(all(/<meta property="og:url" content="([^"]*)"/g), [address]);
    assert.ok(!head.includes('noindex'), page);
    for (const pattern of [/<title>([^<]+)<\/title>/g, /<meta name="description" content="([^"]+)"/g]) {
      const [text, ...more] = all(pattern);
      assert.ok(text && !more.length && !seen.has(text), `${page}: ${text}`);
      seen.add(text);
    }
    const [picture] = all(/<meta property="og:image" content="([^"]*)"/g);
    assert.ok(picture!.startsWith(root) && existsSync(join(site, picture!.slice(root.length))), picture);
    const data = all(/<script id="data" type="application\/ld\+json">(.*?)<\/script>/gs);
    assert.equal(data.length, page === '' || page.startsWith('blog') || page.startsWith('docs/') || page === 'company' ? 1 : 0, page);
    for (const one of data) assert.ok(JSON.parse(one)['@graph'].every((part: { url?: string }) => !part.url || part.url === address), page);
  }
  const map = [...readFileSync(join(site, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
  assert.deepEqual(map.toSorted(), pages.map((page) => root + (page && `${page}/`)).toSorted());
  assert.ok(readFileSync(join(site, 'robots.txt'), 'utf8').includes(`\nSitemap: ${root}sitemap.xml\n`));
  assert.ok(readFileSync(join(site, '404.html'), 'utf8').includes('<meta name="robots" content="noindex">'));
});

test('titles and descriptions fit into the results of a search engine', () => {
  for (const [name, [title, description]] of Object.entries(FOUND)) {
    assert.ok(title.length <= 50 && description.length >= 70 && description.length <= 160, name);
  }
  for (const page of pages.filter((one) => !one.startsWith('docs/'))) {
    const html = readFileSync(join(site, page, 'index.html'), 'utf8');
    const [title, text] = [/<title>([^<]+)</.exec(html)![1]!, /<meta name="description" content="([^"]+)"/.exec(html)![1]!];
    assert.ok(title.length <= 65 && text.length >= 70 && text.length <= 160, `${page}: ${title.length}, ${text.length}`);
  }
});

test('AI assistants and feed readers get every guide and story as text', () => {
  const read = (file: string) => readFileSync(join(site, file), 'utf8');
  const root = /data-site="([^"]+)"/.exec(read('index.html'))![1]!;
  const texts = pages.filter((page) => /^(docs|blog)\/./.test(page));
  assert.ok(texts.length > 25);
  const [list, whole, feed, robots] = [read('llms.txt'), read('llms-full.txt'), read('feed.xml'), read('robots.txt')];
  for (const page of texts) {
    assert.ok(read(`${page}/index.html`).includes(`<link rel="alternate" type="text/markdown" href="${root}${page}.md">`), page);
    assert.match(read(`${page}.md`), /^# /);
    assert.ok(list.includes(`(${root}${page}.md)`) && whole.includes(`<!-- ${root}${page}/ -->`), page);
  }
  for (const post of POSTS) {
    assert.ok(feed.includes(`<link href="${root}blog/${post.name}/"/>`), post.name);
    assert.ok(existsSync(join(site, 'pictures', 'blog', `${post.name}.jpg`)), post.name);
  }
  // Every address of ours in these texts is there.
  for (const text of [list, whole, feed]) {
    for (const [, path] of text.matchAll(new RegExp(`(?<=[("])${root.replaceAll('.', '\\.')}([^)"#\\s]*)`, 'g'))) {
      assert.ok(existsSync(join(site, path!)), `${path} is not there`);
    }
  }
  assert.ok(!robots.includes('Disallow'));
  for (const reader of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Googlebot', 'Google-Extended', 'Bingbot']) assert.ok(robots.includes(`User-agent: ${reader}\n`), reader);
});

test('every shape of the film has the same records, and all of them are somewhere', () => {
  assert.deepEqual(Object.keys(VIEWS).toSorted(), Object.keys(SHAPES).toSorted());
  for (const [name, make] of Object.entries(SHAPES)) {
    const tiles = make();
    assert.equal(tiles.length, COUNT, name);
    assert.ok(tiles.every((tile) => tile.length === NUMBERS && tile.every(Number.isFinite) && [0, 1, 2, 3].includes(tile[7])), name);
    assert.deepEqual(make(), tiles, `${name} is not the same every time`);
  }
  for (const post of POSTS) assert.ok(post.shape in SHAPES, post.name);
});

test('the licences of others come with the website', () => {
  const text = readFileSync(join(site, 'licences.txt'), 'utf8');
  for (const wanted of ['Geeth LLC', 'SIL OPEN FONT LICENSE', 'typefaces/outfit/LICENSE', '@angular/core', 'rxjs']) assert.ok(text.includes(wanted), wanted);
});

test('the text of a guide becomes a page and nothing in it gets loose', () => {
  const made = convert(
    '# A *b*\n\nx <script> `a|<b>` [to](x.md)\n\n## Same\n\n## Same\n\n- one\n  more\n\n  ```sql\n  SELECT 1\n  ```\n- two\n\n| a | b |\n|---|---|\n| `x \\| y` | 2 |\n',
    (to) => `docs/${to}`,
  );
  assert.equal(made.title, 'A b');
  assert.deepEqual(made.headings.map((h) => h.id), ['same', 'same-1']);
  assert.ok(!made.html.includes('<script>'));
  assert.ok(made.html.includes('<code>a|&lt;b&gt;</code> <a href="docs/x.md">to</a>'), made.html);
  assert.ok(made.html.includes('<li>one\nmore<div class="code"><pre tabindex="0"><code><span class="word">SELECT</span>'), made.html);
  assert.ok(made.html.includes('<td><code>x | y</code></td><td>2</td>'), made.html);
  assert.throws(() => convert('# A\n\n<b>raw</b>', String), /not known/);
  assert.equal(highlight("a = '<x>'", 'sql'), "a = <span class=\"text\">'&lt;x&gt;'</span>");
});

test('the search finds the best part of a guide first', () => {
  const guide = convert('# Backups\n\nCopies `a < b`.\n\n## Going back\n\nTo any moment.\n\n```\nrestore\n```\n\n### Keys & more\n\nMoments\n', String);
  assert.deepEqual(partsOf(guide), [
    { id: '', heading: '', text: 'Copies a < b.' },
    { id: 'going-back', heading: 'Going back', text: 'To any moment. restore' },
    { id: 'keys--more', heading: 'Keys & more', text: 'Moments' },
  ]);
  const parts: Part[] = [
    ['queries', 'Queries', 'x', 'Sorting', 'Nothing about a backup, or about finding.'],
    ['backups', 'Backups', '', '', 'Every change is saved.'],
    ['users', 'Users', 'sign', 'Sign in', 'People sign in with a password.'],
  ];
  const places = (words: string) => find(parts, words).map((hit) => hit.guide);
  assert.deepEqual(places('backup'), ['backups', 'queries']);
  assert.deepEqual(places('  SIGN   in '), ['users']);
  assert.deepEqual(places('in'), ['users'], 'the middle of a word does not count');
  assert.deepEqual([places(''), places('sign backup'), places('(['), places('$x')], [[], [], [], []]);
  assert.deepEqual(find(parts, 'in')[0]!.around.filter((one) => one.isHit).map((one) => one.text), ['in']);
});

test('it knows which download somebody needs', () => {
  assert.equal(systemOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
  assert.equal(systemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'mac');
  assert.equal(systemOf('Mozilla/5.0 (X11; Linux x86_64)'), 'linux');
  assert.equal(systemOf('Mozilla/5.0 (Linux; Android 16; Pixel)'), null);
  assert.equal(systemOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)'), null);
});

describe('in a browser', { concurrency: 4, skip: !BROWSER && 'there is no Edge or Chrome here' }, () => {
  let server: Server;
  let address = '';
  let browser: Awaited<ReturnType<typeof startBrowser>>;
  before(async () => {
    [server, address] = await serve();
    browser = await startBrowser();
  });
  after(async () => {
    await browser?.stop();
    server?.close();
    server?.closeAllConnections();
  });

  for (const [size, width, height] of [['wide', 1360, 860], ['narrow', 390, 844]] as const) {
    for (const theme of ['light', 'dark']) {
      test(`every page is fine, ${size} and ${theme}`, async () => {
        const page = await browser.page();
        await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        const features = [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }];
        await page.send('Emulation.setEmulatedMedia', { features });
        const faults: string[] = [];
        for (const name of pages) {
          await page.go(address + name);
          await page.until(`document.querySelectorAll('h1').length === 1`, 'one heading');
          await page.until(`[...document.images].every((i) => { i.loading = 'eager'; return i.complete && i.naturalWidth; })`, 'pictures');
          faults.push(...(await page.faults()).map((fault) => `${name || 'the first page'}: ${fault}`));
          if (['', 'downloads', 'docs', 'docs/queries', 'blog', 'blog/how-to-crash-a-database', 'company'].includes(name)) {
            const high = await page.eval<number>('Math.min(document.documentElement.scrollHeight, 7000)');
            await page.send('Emulation.setDeviceMetricsOverride', { width, height: high, deviceScaleFactor: 1, mobile: false });
            await page.picture(`${name.replace('/', '-') || 'home'}-${size}-${theme}`);
            await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
          }
        }
        assert.deepEqual([...faults, ...page.problems], []);
      });
    }
  }

  test('the panel changes the look of every page', async () => {
    const page = await browser.page();
    const features = [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }];
    await page.send('Emulation.setEmulatedMedia', { features });
    const color = (of: string, what = 'backgroundColor') => page.eval<string>(`getComputedStyle(document.querySelector('${of}')).${what}`);
    await page.go(address);
    const before = [await color('.top'), await color('.hot')];
    await page.click('Geeth Theme');
    await page.sees('Color palettes', 'The theme’s own colors');
    assert.deepEqual([await color('.top'), await color('.hot')], before);
    await page.fill('Search palettes', 'bordeaux gold');
    await page.click('Bordeaux Gold');
    await page.until(`document.documentElement.style.getPropertyValue('--g-page')`, 'other colors');
    assert.notEqual(await color('.hot'), before[1]);
    await page.click('Dark');
    await page.until(`document.documentElement.dataset.mode === 'dark'`, 'dark mode');
    await page.click('Fonts');
    await page.fill('Search fonts', 'opera');
    await page.click('Bright ideas');
    const loaded = `[...document.fonts].some((font) => font.family.includes('Geeth') && font.status === 'loaded')`;
    await page.until(loaded, 'the typeface');
    await page.press('Escape');
    const dark = await color('body', 'color');
    // The look is there before the script of the page runs, and on the other pages as well.
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `document.addEventListener('DOMContentLoaded', () => { window.__first = [document.documentElement.dataset.mode, getComputedStyle(document.querySelector('.top')).backgroundColor]; })`,
    });
    for (const name of ['docs/queries', '']) {
      await page.go(address + name);
      assert.deepEqual(await page.eval('window.__first'), ['dark', await color('.top')]);
      await page.until(`document.querySelector('.g-theme-switch')`, 'the switch');
      assert.equal(await color('body', 'color'), dark);
      assert.match(await color('h1', 'fontFamily'), /Geeth/);
      await page.until(loaded, 'the typeface');
    }
    await page.click('Geeth Theme');
    await page.click('Reset');
    await page.until(`!document.documentElement.style.getPropertyValue('--g-page')`, 'its own colors');
    // Every choice under Size does something here.
    await page.click('Size');
    const sizes = async () => [parseFloat(await color('p', 'fontSize')), parseFloat(await color('.button', 'paddingTop'))] as const;
    const usual = await sizes();
    await page.click('Larger');
    await page.until(`document.documentElement.dataset.text === 'larger'`, 'larger text');
    assert.ok((await sizes())[0] > usual[0] * 1.15);
    await page.click('Compact');
    await page.until(`document.documentElement.dataset.density === 'compact'`, 'less room');
    assert.ok((await sizes())[1] < usual[1]);
    await page.click('Reset');
    await page.until(`!document.documentElement.dataset.text && !document.documentElement.dataset.density`, 'the standard');
    assert.deepEqual(await sizes(), usual);
    await page.click('Themes');
    const stars = `[...document.querySelectorAll('[data-set-theme]')].map((card) => !!card.querySelector('[aria-label="Default"]'))`;
    assert.deepEqual(await page.eval(`${stars}.flatMap((has, n) => has ? [n] : [])`), [0]);
    assert.equal(await page.eval(`document.querySelector('[data-set-theme]').dataset.setTheme`), 'kickblock');
    assert.deepEqual([await color('.top'), await color('.hot')], before);
    assert.deepEqual(page.problems, []);
  });

  test('text can be read with every palette and in every theme', async () => {
    const page = await browser.page();
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const looks = [
      ...PALETTES.map((one, n) => ({ palette: one.id, theme: 'kickblock', mode: n % 2 ? 'dark' : 'light' })),
      ...THEMES.map((one, n) => ({ palette: '', theme: one.id, mode: n % 2 ? 'dark' : 'light' })),
    ] as const;
    const faults: string[] = [];
    for (const name of ['', 'downloads', 'docs/queries', 'company', 'blog/how-to-crash-a-database']) {
      await page.go(address + name);
      await page.until(`document.querySelector('.g-theme-switch')`, 'the switch');
      for (const look of name ? looks.filter((_, n) => n % 9 === 0) : looks) {
        const [theme, palette] = [THEMES.find((one) => one.id === look.theme)!, PALETTES.find((one) => one.id === look.palette)];
        const style = palette ? lookTokens(theme, look.mode, { palette }) : themeTokens(theme, look.mode);
        await page.eval(`(() => {
          const root = document.documentElement;
          Object.assign(root.dataset, ${JSON.stringify({ theme: look.theme, mode: look.mode })});
          root.style.cssText = ${JSON.stringify(Object.entries(style!).map(([key, value]) => `${key}:${value}`).join(';'))};
        })()`);
        // The library makes text just readable enough, and whole numbers for its colors can cost a thousandth.
        const found = (await page.faults()).filter((fault) => !fault.startsWith('4.50 '));
        faults.push(...found.map((fault) => `${name || 'the first page'} with ${JSON.stringify(look)}: ${fault}`));
      }
    }
    assert.deepEqual(faults, []);
  });

  test('the film follows the scrolling and the mouse, and stands still for those who want that', async () => {
    const page = await browser.page();
    // Tells what was drawn: how often, how much of the canvas it covers, and from which side the records are seen.
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `{
      const film = window.__film = { count: 0, way: 0, turn: 0, covered: 0, look: false };
      const gl = WebGL2RenderingContext.prototype;
      const { drawArraysInstanced, uniform1f, uniformMatrix4fv } = gl;
      gl.uniformMatrix4fv = function (place, flip, m) { film.turn = Math.atan2(m[8], m[0]); uniformMatrix4fv.call(this, place, flip, m); };
      gl.drawArraysInstanced = function (...all) {
        drawArraysInstanced.apply(this, all);
        film.count++;
        if (!film.look) return;
        const [w, h] = [this.drawingBufferWidth, this.drawingBufferHeight];
        const dots = new Uint8Array(w * h * 4);
        this.readPixels(0, 0, w, h, this.RGBA, this.UNSIGNED_BYTE, dots);
        let covered = 0;
        for (let i = 3; i < dots.length; i += 4) if (dots[i] === 255) covered++;
        film.covered = covered / w / h;
      };
    }` });
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 860, deviceScaleFactor: 1, mobile: false });
    await page.go(address);
    // Without WebGL, the text is there and nothing else.
    if (await page.until<string>(`document.querySelector('.film.still') ? 'still' : document.querySelector('.film.playing') && 'playing'`, 'the film') === 'still') {
      await page.sees('One database for every way you ask');
      return;
    }
    const drawn = async (what: string) => {
      await page.eval(`Object.assign(__film, { covered: 0, look: true }); dispatchEvent(new Event('scroll'))`);
      const covered = await page.until<number>('__film.covered', what);
      await page.eval('__film.look = false');
      assert.ok(covered > 0.02 && covered < 0.8, `${what}: ${covered}`);
      return covered;
    };
    const first = await drawn('the drum');
    // Without a graphics card, the film soon stops moving by itself.
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const isSlow = await page.eval<boolean>(`!!document.querySelector('.film.slow')`);
    const move = (x: number) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 430 });
    const turned = async (x: number) => {
      await move(x);
      await new Promise((resolve) => setTimeout(resolve, 900));
      return page.eval<number>('__film.turn');
    };
    const [left, right] = [await turned(5), await turned(1355)];
    assert.ok(isSlow || Math.abs(left - right) > 0.2, `${left} and ${right}`);
    for (const shape of ['table', 'copies', 'noise']) {
      await page.eval(`document.querySelector('[data-film=${shape}]').scrollIntoView({ behavior: 'instant' })`);
      await new Promise((resolve) => setTimeout(resolve, 900));
      assert.notEqual(await drawn(shape), first);
    }

    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await new Promise((resolve) => setTimeout(resolve, 500));
    const count = await page.eval<number>('__film.count');
    await move(20);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(await page.eval('__film.count'), count, 'it goes on');
    // The same without the wish of the system, if it is turned off in the panel.
    await page.eval(`document.documentElement.dataset.effects = 'off'`);
    await page.send('Emulation.setEmulatedMedia', { features: [] });
    await new Promise((resolve) => setTimeout(resolve, 500));
    const still = await page.eval<number>('__film.count');
    await move(1300);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(await page.eval('__film.count'), still, 'it goes on without effects');
    await page.eval(`document.querySelector('[data-film=bars]').scrollIntoView({ behavior: 'instant' })`);
    await page.until(`__film.count > ${count}`, 'the bars');
    assert.deepEqual(page.problems, []);
  });

  test('who scrolls and clicks before the program of the page is there stays where they are', async () => {
    const [late, there] = await serve(1000);
    try {
      const page = await browser.page();
      for (const [name, place, top] of [['docs/queries/', '', 1500], ['docs/jobs/', '#saving', 0], ['', '', 1500]] as const) {
        await page.send('Page.navigate', { url: 'about:blank' });
        await page.send('Page.navigate', { url: there + name + place });
        await page.until(`location.href.startsWith('http') && document.readyState !== 'loading' && document.querySelector('.bottom')`, 'the page');
        assert.equal(await page.eval(`!!document.querySelector('.g-theme-switch')`), false, 'the program is there already');
        if (top) await page.eval(`scrollTo({ top: ${top}, behavior: 'instant' })`);
        if (!name) await page.eval(`document.querySelectorAll('.tabs button')[2].click()`);
        await page.until(`document.querySelector('.g-theme-switch')`, 'the program');
        // The parts of a page come one after the other, each as late as the one before.
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (top) assert.equal(await page.eval('Math.round(scrollY)'), top, name);
        // The typeface can come after the jump and move the text a little.
        else assert.ok(Math.abs((await page.eval<number>(`document.getElementById('saving').getBoundingClientRect().top`)) - 88) < 20, name);
        if (!name) assert.equal(await page.eval(`document.querySelector('.tabs [aria-pressed=true]').textContent`), 'Performance');
      }
    } finally {
      late.close();
      late.closeAllConnections();
    }
  });

  test('somebody finds the download, a guide and a place in it', async () => {
    const page = await browser.page();
    await page.go(address);
    const system = systemOf(await page.eval('navigator.userAgent'))!;
    // On GitHub's computers the first click sometimes misses, because the page still moves. A person clicks again.
    const isShown = `document.querySelector('.look img').src.includes('performance')`;
    for (let clicks = 0; clicks < 3 && !(await page.eval(isShown)); clicks++) {
      await page.click('Performance');
      await page.eval(`new Promise((done) => setTimeout(done, 1000))`);
    }
    await page.until(isShown, 'the picture');
    await page.click('All downloads');
    await page.sees('Download geethdb', 'geethdb-linux-arm64.tar.gz');
    assert.equal(await page.eval(`document.querySelector('.downloads tr.yours a').href.includes('${system}')`), true);
    await page.click('Linux');
    await page.sees('tar -xzf geethdb-linux-x64.tar.gz');
    await page.click('Docs');
    await page.click('Queries');
    await page.sees('geethdb takes SQL and document queries');
    await page.click('jobs');
    await page.until(`location.pathname === '${base}docs/jobs/' && document.title.startsWith('Big data jobs')`, 'the guide on jobs');
    const told = `[document.querySelector('link[rel=canonical]').href, document.querySelectorAll('#data').length, JSON.parse(document.getElementById('data').textContent)['@graph'][0].url]`;
    const jobs = await page.eval<[string, number, string]>(told);
    assert.ok(jobs[0].endsWith(`${base}docs/jobs/`), jobs[0]);
    assert.deepEqual(jobs.slice(1), [1, jobs[0]]);
    await page.click('below');
    await page.until(`location.hash === '#saving' && Math.abs(document.getElementById('saving').getBoundingClientRect().top - 88) < 5`, 'the place');
    await page.until(`document.querySelector('.places a.here')?.textContent.trim() === 'Saving'`, 'the place in the list');
    await page.click('Blog');
    // The page begins at its top, and nobody can click before that.
    await page.until(`document.title.startsWith('Blog') && scrollY === 0`, 'the blog');
    await page.click('Three servers, and no arbiter');
    await page.until(`location.pathname === '${base}blog/three-servers-and-no-arbiter/' && document.querySelector('h1').textContent.startsWith('Three servers')`, 'the story');
    assert.equal(await page.eval(`JSON.parse(document.getElementById('data').textContent)['@graph'][0]['@type']`), 'BlogPosting');
    await page.click('Company');
    await page.sees('Geeth LLC', 'Geeth Design', 'geeth.world', 'GEETH Consulting');
    await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))`);
    await page.sees('Try “backup”');
    await page.fill('Search the docs', 'sign in password');
    await page.sees('Sign in with a password');
    await page.press('Enter');
    await page.until(`location.pathname === '${base}docs/users/' && location.hash === '#sign-in-with-a-password'
      && Math.abs(document.getElementById('sign-in-with-a-password').getBoundingClientRect().top - 88) < 5`, 'what was found');
    assert.equal(await page.eval(`document.querySelector('dialog').open`), false);
    await page.go(`${address}nowhere/else`);
    await page.sees('There is no record with this key');
    await page.until(`document.querySelector('meta[name=robots]')?.content === 'noindex'`, 'nothing for search engines');
    assert.deepEqual(page.problems.filter((p) => !p.includes('404')), []);
  });
});
