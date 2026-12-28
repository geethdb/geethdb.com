// Looks at the finished website the way GitHub Pages serves it: npm run build && npm test
// PICTURES=folder saves pictures of the pages.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { highlight } from '../src/app/highlight.ts';
import { systemOf } from '../src/app/release.ts';
import { convert } from '../tools/markdown.ts';
import { BROWSER, startBrowser } from './browser.ts';

const site = join(import.meta.dirname, '..', 'dist', 'website', 'browser');
// The folder in which the website will be, such as /geethdb.com/. tools/online.ts sets it.
const base = /<base href="([^"]+)"/.exec(readFileSync(join(site, 'index.html'), 'utf8'))![1]!;
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff': 'font/woff',
};
const pages = readdirSync(site, { recursive: true, encoding: 'utf8' })
  .filter((file) => /(^|[\\/])index\.html$/.test(file) && !file.startsWith('404'))
  .map((file) => file.replaceAll('\\', '/').replace(/\/?index\.html$/, ''));

function serve(): Promise<[Server, string]> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://x').pathname);
    let file = path.startsWith(base) ? join(site, path.slice(base.length)) : join(site, 'nowhere');
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) return void response.writeHead(301, { location: `${path}/` }).end();
      file = join(file, 'index.html');
    }
    const isThere = existsSync(file);
    if (!isThere) file = join(site, '404', 'index.html');
    response.writeHead(isThere ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(readFileSync(file));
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
      if (hash) assert.ok(readFileSync(target, 'utf8').includes(`id="${hash.slice(1)}"`), `${page} links to ${address}`);
      count++;
    }
  }
  assert.ok(count > 500, `only ${count} links`);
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
  assert.ok(made.html.includes('<li>one\nmore<pre tabindex="0"><code><span class="word">SELECT</span>'), made.html);
  assert.ok(made.html.includes('<td><code>x | y</code></td><td>2</td>'), made.html);
  assert.throws(() => convert('# A\n\n<b>raw</b>', String), /not known/);
  assert.equal(highlight("a = '<x>'", 'sql'), "a = <span class=\"text\">'&lt;x&gt;'</span>");
});

test('it knows which download somebody needs', () => {
  assert.equal(systemOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
  assert.equal(systemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'mac');
  assert.equal(systemOf('Mozilla/5.0 (X11; Linux x86_64)'), 'linux');
  assert.equal(systemOf('Mozilla/5.0 (Linux; Android 16; Pixel)'), null);
  assert.equal(systemOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)'), null);
});

describe('in a browser', { skip: !BROWSER && 'there is no Edge or Chrome here' }, () => {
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
          if (['', 'downloads', 'docs', 'docs/queries'].includes(name)) {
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

  test('somebody finds the download, a guide and a place in it', async () => {
    const page = await browser.page();
    await page.go(address);
    await page.click('Documents');
    await page.sees('{item: "Compass", total: 64.50}');
    const system = systemOf(await page.eval('navigator.userAgent'))!;
    await page.click('All systems');
    await page.sees('Download geethdb', 'geethdb-linux-arm64.tar.gz');
    assert.equal(await page.eval(`document.querySelector('.downloads tr.yours a').href.includes('${system}')`), true);
    await page.click('Linux');
    await page.sees('tar -xzf geethdb-linux-x64.tar.gz');
    await page.click('Guides');
    await page.click('Queries');
    await page.sees('geethdb takes SQL and document queries');
    await page.click('jobs');
    await page.until(`location.pathname === '${base}docs/jobs' && document.title.startsWith('Jobs')`, 'the guide on jobs');
    await page.click('below');
    await page.until(`location.hash === '#saving' && Math.abs(document.getElementById('saving').getBoundingClientRect().top) < 200`, 'the place');
    await page.go(`${address}nowhere/else`);
    await page.sees('This page is not on the chart');
    assert.deepEqual(page.problems.filter((p) => !p.includes('404')), []);
  });
});
