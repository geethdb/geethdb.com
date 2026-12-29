// Looks at the finished website the way GitHub Pages serves it: npm run build && npm test
// PICTURES=folder saves pictures of the pages.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { find } from '../src/app/find.ts';
import type { Part } from '../src/app/find.ts';
import { highlight } from '../src/app/highlight.ts';
import { systemOf } from '../src/app/release.ts';
import { convert, partsOf } from '../tools/markdown.ts';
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

test('the licences of others come with the website', () => {
  const text = readFileSync(join(site, 'licences.txt'), 'utf8');
  for (const wanted of ['Geeth LLC', 'SIL OPEN FONT LICENSE', '@angular/core', 'rxjs']) assert.ok(text.includes(wanted), wanted);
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
    // The needle goes the shorter way around, and the picture and the servers answer to clicks as well.
    await page.click('Performance');
    await page.until(`document.querySelector('.look img').src.includes('performance')`, 'the picture');
    await page.click('Server 1, the primary');
    await page.sees('Server 1 is off. Within one to two seconds, the others choose a new primary.');
    await page.sees('Server 2 has taken over. Every confirmed change is still there.');
    await page.click('Server 2, the primary');
    await page.sees('Only one of three is left.');
    await page.click('Server 1');
    await page.sees('Server 1 is the primary now.');
    await page.click('Three groups of three');
    await page.click('Server B3');
    await page.sees('Server B3 is off. Two of three are enough, so everything goes on.');
    await page.click('All downloads');
    await page.sees('Download geethdb', 'geethdb-linux-arm64.tar.gz');
    assert.equal(await page.eval(`document.querySelector('.downloads tr.yours a').href.includes('${system}')`), true);
    await page.click('Linux');
    await page.sees('tar -xzf geethdb-linux-x64.tar.gz');
    await page.click('Docs');
    await page.click('Queries');
    await page.sees('geethdb takes SQL and document queries');
    await page.click('jobs');
    await page.until(`location.pathname === '${base}docs/jobs' && document.title.startsWith('Jobs')`, 'the guide on jobs');
    await page.click('below');
    await page.until(`location.hash === '#saving' && Math.abs(document.getElementById('saving').getBoundingClientRect().top - 88) < 5`, 'the place');
    await page.until(`document.querySelector('.places a.here')?.textContent.trim() === 'Saving'`, 'the place in the list');
    await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))`);
    await page.sees('Try “backup”');
    await page.fill('Search the docs', 'sign in password');
    await page.sees('Sign in with a password');
    await page.press('Enter');
    await page.until(`location.pathname === '${base}docs/users' && location.hash === '#sign-in-with-a-password'
      && Math.abs(document.getElementById('sign-in-with-a-password').getBoundingClientRect().top - 88) < 5`, 'what was found');
    assert.equal(await page.eval(`document.querySelector('dialog').open`), false);
    await page.go(`${address}nowhere/else`);
    await page.sees('This page is not on the chart');
    assert.deepEqual(page.problems.filter((p) => !p.includes('404')), []);
  });
});
