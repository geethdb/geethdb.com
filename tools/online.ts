// Makes the finished website ready for GitHub Pages: BASE=/folder/ npm run online
// BASE is the folder in which it will be, or / for a domain of its own.

import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const site = join(import.meta.dirname, '..', 'dist', 'website', 'browser');
const base = process.env['BASE'] || '/';
if (!/^\/([\w.-]+\/)*$/.test(base)) throw new Error(`BASE has to begin and end with a slash: ${base}`);

const pages = readdirSync(site, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
for (const page of pages) {
  const html = readFileSync(join(site, page), 'utf8');
  const old = /<base href="([^"]*)"/.exec(html)?.[1];
  if (!old) throw new Error(`${page} has no base`);
  // The addresses that Angular has written begin with the base. Those in the guides do not.
  writeFileSync(join(site, page), html.replaceAll(`href="${old}`, `href="${base}`));
}
copyFileSync(join(site, '404', 'index.html'), join(site, '404.html'));
writeFileSync(join(site, '.nojekyll'), '');
console.log(`${pages.length} pages for ${base}`);
