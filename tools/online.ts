// Makes the finished website ready for GitHub Pages: SITE=https://geethdb.com/ npm run online
// SITE is the address where it will be, which can end with a folder. It goes into every page, and robots.txt and the
// sitemap tell search engines about it. AI assistants read text better than pages, so they get every guide and story as
// Markdown too: beside its page, in a list (llms.txt), and all of them in one file (llms-full.txt).

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { FOUND } from '../src/app/guides/found.ts';
import { GROUPS } from '../src/app/guides/made/index.ts';
import { POSTS } from '../src/app/posts/made/index.ts';
import { KEY } from './announce.ts';
import { readPosts } from './posts.ts';

const root = join(import.meta.dirname, '..');
const folder = join(root, 'dist', 'website', 'browser');
// GitHub says http as long as the certificate of a new domain is not there. The address for good is the one with https.
const site = (process.env['SITE'] || 'https://geethdb.com/').replace(/^http:/, 'https:').replace(/\/*$/, '/');
const { origin, pathname: base } = new URL(site);
if (site !== origin + base || !/^\/([\w.-]+\/)*$/.test(base)) throw new Error(`SITE is not the address of a folder: ${site}`);

/** The day of the last change of a guide, if the whole history of the guides is here. */
const docs = [join(root, 'docs'), join(root, '..', 'docs')].find((one) => existsSync(join(one, 'README.md')))!;
const git = (...words: string[]) => execFileSync('git', ['-C', docs, ...words], { encoding: 'utf8' }).trim();
const hasDays = git('rev-parse', '--is-shallow-repository') === 'false';
const dayOf = (guide: string) => (hasDays ? git('log', '-1', '--format=%cs', '--', `${guide}.md`) : '');

// The texts: `path` is the page of each, and its Markdown is beside it, such as docs/search.md.
type Text = { path: string; title: string; about: string; text: string };
const guides = GROUPS.flatMap((group) => group.guides).map(({ name, title, about }): Text => {
  const text = readFileSync(join(docs, `${name}.md`), 'utf8').replace(/\r/g, '');
  const whole = text.replace(/\]\((?!https?:|#)([\w-]+)\.md(#[\w-]+)?\)/g, (_, to, part = '') => `](${site}docs/${to === 'README' ? '' : `${to}/`}${part})`);
  return { path: `docs/${name}`, title, about: FOUND[name]?.[1] ?? about, text: whole };
});
const stories = readPosts().map(({ name, about, text }): Text => {
  const { title } = POSTS.find((post) => post.name === name)!;
  return { path: `blog/${name}`, title, about: about.description, text: text.replaceAll('](/', `](${site}`) };
});
const texts = [...guides, ...stories];
for (const { path, text } of texts) writeFileSync(join(folder, `${path}.md`), `${text.trim()}\n\nFrom ${site}${path}/, © Geeth LLC\n`);

const pages = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
const found: string[] = [];
for (const page of pages) {
  const html = readFileSync(join(folder, page), 'utf8');
  const [oldBase, oldSite] = [/<base href="([^"]*)"/.exec(html)?.[1], /data-site="([^"]*)"/.exec(html)?.[1]];
  if (!oldBase || !oldSite) throw new Error(`${page} has no base or no address`);
  // The addresses that Angular has written begin with the base. Those in the guides do not.
  const end = html.indexOf('</head>');
  let head = html.slice(0, end).replaceAll(oldSite, site).replaceAll(`href="${oldBase}`, `href="${base}`);
  const path = page.replaceAll('\\', '/').replace(/\/index\.html$/, '');
  if (texts.some((one) => one.path === path)) head += `<link rel="alternate" type="text/markdown" href="${site}${path}.md">`;
  writeFileSync(join(folder, page), head + html.slice(end).replaceAll(`href="${oldBase}`, `href="${base}`));
  // Angular also makes index.csr.html, which nobody is led to.
  if (/(^|[\\/])index\.html$/.test(page) && !head.includes('content="noindex"')) found.push(/<link rel="canonical" href="([^"]+)"/.exec(head)![1]!);
}

const entries = found.sort().map((address) => {
  const [, kind, name = ''] = /\/(docs|blog)\/([\w-]+)\/$/.exec(address) ?? [];
  const day = kind === 'docs' ? dayOf(name) : (POSTS.find((post) => post.name === name)?.date ?? '');
  return `  <url><loc>${address}</loc>${day && `<lastmod>${day}</lastmod>`}</url>\n`;
});
const names = 'http://www.sitemaps.org/schemas/sitemap/0.9';
writeFileSync(join(folder, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${names}">\n${entries.join('')}</urlset>\n`);

// Everybody may read everything. Those that read for AI assistants are named, so that nobody has to guess.
const robots = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  'Googlebot', 'Google-Extended', 'Bingbot', 'Applebot', 'Applebot-Extended', 'DuckDuckBot', 'DuckAssistBot', 'MistralAI-User', 'meta-externalagent', 'Amazonbot', 'CCBot',
];
writeFileSync(join(folder, 'robots.txt'), `User-agent: *\nAllow: /\n\n${robots.map((one) => `User-agent: ${one}\n`).join('')}Allow: /\n\nSitemap: ${site}sitemap.xml\n`);

const list = (all: Text[]) => all.map(({ path, title, about }) => `- [${title}](${site}${path}.md): ${about}`).join('\n');
const intro = `# geethdb

> geethdb is a database by Geeth LLC. A single program for Windows, Linux and Mac answers SQL, document queries in the style of MongoDB, big jobs, full-text and vector search from the same data. It has replica sets without an arbiter, clusters, encryption from the start, backups to any moment, and a user interface in the browser, geeth navigator.

geethdb is written in Rust and is proprietary: all rights reserved. It is young. No expert from outside has checked its security yet, and it has not been through a power cut of a real computer. The guides name the limits of each part, and the benchmarks also say where others are faster.
`;
writeFileSync(join(folder, 'llms.txt'), `${intro}
## Guides

${list(guides)}

## Stories from the making of it

${list(stories)}

## More

- [Everything in one file](${site}llms-full.txt): all guides and stories
- [Downloads](${site}downloads/): the program for each system
- [Geeth LLC](${site}company/): the company behind geethdb
- [Report a problem](https://github.com/geethdb/docs/issues)
`);
writeFileSync(join(folder, 'llms-full.txt'), `${intro}\n${texts.map(({ path, text }) => `<!-- ${site}${path}/ -->\n\n${text.trim()}\n`).join('\n\n')}`);

const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
writeFileSync(join(folder, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>The blog of geethdb</title>
  <id>${site}blog/</id>
  <link href="${site}blog/"/>
  <link rel="self" href="${site}feed.xml"/>
  <updated>${POSTS[0]!.date}T00:00:00Z</updated>
  <author><name>Geeth LLC</name></author>
${POSTS.map(({ name, title, description, date }) => `  <entry>
    <title>${safe(title)}</title>
    <id>${site}blog/${name}/</id>
    <link href="${site}blog/${name}/"/>
    <updated>${date}T00:00:00Z</updated>
    <summary>${safe(description)}</summary>
  </entry>`).join('\n')}
</feed>
`);
// Shows search engines that whoever tells them about changes (tools/announce.ts) is the owner of the website. It is no secret.
writeFileSync(join(folder, `${KEY}.txt`), KEY);
copyFileSync(join(folder, '404', 'index.html'), join(folder, '404.html'));
writeFileSync(join(folder, '.nojekyll'), '');
console.log(`${pages.length} pages for ${site}, ${found.length} of them for search engines`);
