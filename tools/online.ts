// Makes the finished website ready for GitHub Pages: SITE=https://geethdb.com/ npm run online
// SITE is the address where it will be, which can end with a folder. It goes into every page, and robots.txt and the
// sitemap tell search engines about it.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const folder = join(root, 'dist', 'website', 'browser');
// GitHub says http as long as the certificate of a new domain is not there. The address for good is the one with https.
const site = (process.env['SITE'] || 'https://geethdb.com/').replace(/^http:/, 'https:').replace(/\/*$/, '/');
const { origin, pathname: base } = new URL(site);
if (site !== origin + base || !/^\/([\w.-]+\/)*$/.test(base)) throw new Error(`SITE is not the address of a folder: ${site}`);

/** The day of the last change of a guide, if the whole history of the guides is here. */
const docs = [join(root, 'docs'), join(root, '..', 'docs')].find((one) => existsSync(join(one, 'README.md')));
const git = (...words: string[]) => execFileSync('git', ['-C', docs!, ...words], { encoding: 'utf8' }).trim();
const hasDays = docs && git('rev-parse', '--is-shallow-repository') === 'false';
const dayOf = (guide: string) => (hasDays ? git('log', '-1', '--format=%cs', '--', `${guide}.md`) : '');

const pages = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
const found: string[] = [];
for (const page of pages) {
  const html = readFileSync(join(folder, page), 'utf8');
  const [oldBase, oldSite] = [/<base href="([^"]*)"/.exec(html)?.[1], /data-site="([^"]*)"/.exec(html)?.[1]];
  if (!oldBase || !oldSite) throw new Error(`${page} has no base or no address`);
  // The addresses that Angular has written begin with the base. Those in the guides do not.
  const end = html.indexOf('</head>');
  const head = html.slice(0, end).replaceAll(oldSite, site).replaceAll(`href="${oldBase}`, `href="${base}`);
  writeFileSync(join(folder, page), head + html.slice(end).replaceAll(`href="${oldBase}`, `href="${base}`));
  // Angular also makes index.csr.html, which nobody is led to.
  if (/(^|[\\/])index\.html$/.test(page) && !head.includes('content="noindex"')) found.push(/<link rel="canonical" href="([^"]+)"/.exec(head)![1]!);
}

const entries = found.sort().map((address) => {
  const guide = /\/docs\/([\w-]+)\/$/.exec(address)?.[1];
  const day = guide ? dayOf(guide) : '';
  return `  <url><loc>${address}</loc>${day && `<lastmod>${day}</lastmod>`}</url>\n`;
});
const names = 'http://www.sitemaps.org/schemas/sitemap/0.9';
writeFileSync(join(folder, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${names}">\n${entries.join('')}</urlset>\n`);
writeFileSync(join(folder, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
copyFileSync(join(folder, '404', 'index.html'), join(folder, '404.html'));
writeFileSync(join(folder, '.nojekyll'), '');
console.log(`${pages.length} pages for ${site}, ${found.length} of them for search engines`);
