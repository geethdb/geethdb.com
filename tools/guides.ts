// Makes the pages under /docs from the guides: npm run guides
// The guides are a project of their own, https://github.com/geethdb/docs. They are looked for in the folder docs here
// and beside this folder.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { convert, partsOf } from './markdown.ts';
import type { Guide } from './markdown.ts';

const root = join(import.meta.dirname, '..');
const from = [join(root, 'docs'), join(root, '..', 'docs')].find((folder) => existsSync(join(folder, 'README.md')));
if (!from) throw new Error('the guides are missing: git clone https://github.com/geethdb/docs.git');
const to = join(root, 'src', 'app', 'guides', 'made');

/** The guides in the order of the overview, in its groups. */
type Group = { title: string; guides: { name: string; about: string }[] };
function groupsOf(overview: string, names: string[]): Group[] {
  const groups: Group[] = [];
  const seen = new Set<string>();
  for (const line of overview.split(/\r?\n/)) {
    if (line.startsWith('## ')) groups.push({ title: line.slice(3).trim(), guides: [] });
    const [, name, about] = /^\| \[[^\]]+\]\(([\w-]+)\.md\) \| (.+) \|$/.exec(line) ?? [];
    if (name && !seen.has(name)) groups.at(-1)!.guides.push({ name, about: about! });
    if (name) seen.add(name);
  }
  groups.unshift({ title: 'Start here', guides: [{ name: 'getting-started', about: 'the first steps, from the download to backups' }] });
  seen.add('getting-started');
  const inside: Record<string, string> = {
    'storage-format': 'the files, byte by byte, and the rules that keep data safe',
    security: 'what geethdb promises against whom, how, and where it is weakest',
  };
  groups.push({ title: 'Look inside', guides: Object.entries(inside).map(([name, about]) => ({ name, about })) });
  Object.keys(inside).forEach((name) => seen.add(name));
  const missing = names.filter((name) => !seen.has(name));
  if (missing.length) throw new Error(`these guides are not in the overview: ${missing.join(', ')}`);
  return groups.filter((group) => group.guides.length);
}

const names = readdirSync(from).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.slice(0, -3));
const guides = new Map<string, Guide>();
const links: [string, string, string][] = [];
for (const name of names) {
  guides.set(name, convert(readFileSync(join(from, `${name}.md`), 'utf8'), (address) => {
    if (/^https?:/.test(address)) return address;
    const [, file = '', part = ''] = /^([\w-]+\.md)?(?:#(.+))?$/.exec(address) ?? [];
    if (!file && !part) throw new Error(`${name}.md has a link that leads nowhere: ${address}`);
    const guide = file ? file.slice(0, -3) : name;
    if (guide === 'README') return 'docs/';
    links.push([name, guide, part]);
    return part ? `docs/${guide}/#${part}` : `docs/${guide}/`;
  }));
}
for (const [name, guide, part] of links) {
  const target = guides.get(guide);
  if (!target || (part && !target.html.includes(`id="${part}"`))) throw new Error(`${name}.md has a broken link to ${guide} ${part}`);
}

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const [name, guide] of guides) writeFileSync(join(to, `${name}.ts`), `export default ${JSON.stringify(guide)};\n`);
const groups = groupsOf(readFileSync(join(from, 'README.md'), 'utf8'), names).map((group) => ({
  ...group,
  guides: group.guides.map((guide) => ({ ...guide, title: guides.get(guide.name)!.title })),
}));
writeFileSync(join(to, 'index.ts'), `// Made by tools/guides.ts
export const GROUPS = ${JSON.stringify(groups, null, 2)};
export const GUIDES: Record<string, () => Promise<{ default: { title: string; html: string; headings: { id: string; text: string; level: number }[] } }>> = {
${names.map((name) => `  '${name}': () => import('./${name}.ts'),`).join('\n')}
};
`);
const parts = groups.flatMap((group) => group.guides).flatMap(({ name, title }) =>
  partsOf(guides.get(name)!).map((part) => [name, title, part.id, part.heading, part.text]),
);
writeFileSync(join(to, 'all-parts.ts'), `import type { Part } from '../../find.ts';\nexport default ${JSON.stringify(parts)} as Part[];\n`);
console.log(`${names.length} guides from ${from}, ${links.length} links`);
