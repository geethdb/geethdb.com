// Makes the pages under /blog from posts/*.md: npm run guides
// Each begins with a few lines between ---: description, date, and the shape and field (see styles.css) of its picture.

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { convert, partsOf } from './markdown.ts';

const root = join(import.meta.dirname, '..');
const to = join(root, 'src', 'app', 'posts', 'made');
/** Of the posts of one day, these come first and in this order. */
const ORDER = [
  'a-million-orders-on-every-core', 'one-table-five-questions', 'how-to-crash-a-database', 'the-ten-nearest-of-a-million', 'the-cache-that-kept-the-wrong-things',
  'three-servers-and-no-arbiter', 'an-answer-you-can-check', 'a-relay-that-cannot-read',
];

type Source = { name: string; about: { description: string; date: string; shape: string; field: string }; text: string };

export function readPosts(): Source[] {
  const all = readdirSync(join(root, 'posts')).filter((file) => file.endsWith('.md')).map((file): Source => {
    const [, head, text] = /^---\n(.*?)\n---\n(.*)$/s.exec(readFileSync(join(root, 'posts', file), 'utf8').replace(/\r/g, ''))!;
    const about = Object.fromEntries(head!.split('\n').map((line) => /^(\w+): (.*)$/.exec(line)!.slice(1)));
    for (const wanted of ['description', 'date', 'shape', 'field']) if (!about[wanted]) throw new Error(`${file} does not say its ${wanted}`);
    return { name: file.slice(0, -3), about, text: text! };
  });
  const place = ({ name }: Source) => (ORDER.indexOf(name) + 1 || 99);
  return all.sort((a, b) => b.about.date.localeCompare(a.about.date) || place(a) - place(b));
}

if (import.meta.main) {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  const posts = readPosts().map(({ name, about, text }) => {
    // Addresses in the pages are relative to the base, which can be a folder.
    const made = convert(text, (address) => address.replace(/^\/(?!\/)/, ''));
    const words = partsOf(made).reduce((sum, part) => sum + part.text.split(' ').length, 0);
    writeFileSync(join(to, `${name}.ts`), `export default ${JSON.stringify(made.html)};\n`);
    return { name, title: made.title, ...about, minutes: Math.max(1, Math.round(words / 220)) };
  });
  writeFileSync(join(to, 'index.ts'), `// Made by tools/posts.ts
export type Post = { name: string; title: string; description: string; date: string; shape: string; field: string; minutes: number };
export const POSTS: Post[] = ${JSON.stringify(posts, null, 2)};
export const TEXTS: Record<string, () => Promise<{ default: string }>> = {
${posts.map(({ name }) => `  '${name}': () => import('./${name}.ts'),`).join('\n')}
};
`);
  console.log(`${posts.length} posts`);
}
