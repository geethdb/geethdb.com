// Tells the search engines behind IndexNow (Bing, Yandex and others) which pages there are, after they went online:
// node tools/announce.ts. Assistants that search with Bing find them sooner this way. Google does not take part.
// It only does that at an address of our own, because the pages in a folder of github.io will move.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The same text is at the address of the website. It is no secret. */
export const KEY = 'c62b99e1cdc4fcbff9778606a1d99d5c';

if (import.meta.main) {
  const map = readFileSync(join(import.meta.dirname, '..', 'dist', 'website', 'browser', 'sitemap.xml'), 'utf8');
  const pages = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
  const { origin, host } = new URL(pages[0]!);
  if (!pages.includes(`${origin}/`)) console.log(`${pages[0]} is in a folder, so nobody is told`);
  else {
    const body = JSON.stringify({ host, key: KEY, keyLocation: `${origin}/${KEY}.txt`, urlList: pages });
    const answer = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body });
    console.log(`${pages.length} pages of ${host}: ${answer.status} ${answer.statusText}`);
    if (!answer.ok) process.exitCode = 1;
  }
}
