// Puts the licences of the packages and the typefaces next to the pages: npm run build does this at the end.
// Angular writes them to a folder that is not published, but they have to come with the website.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const site = join(root, 'dist', 'website', 'browser');
const read = (...path: string[]) => readFileSync(join(...path), 'utf8').trim();
const line = '='.repeat(80);

// All typefaces have the same licence. The makers are named here, and each folder has the text for its own.
const makers = readdirSync(join(site, 'typefaces')).map((name) => {
  const text = read(site, 'typefaces', name, 'LICENSE');
  if (!/SIL Open Font License/i.test(text)) throw new Error(`${name} has another licence`);
  return `${/^.*copyright.*$/im.exec(text)![0].trim()}\n  typefaces/${name}/LICENSE`;
});
const parts = [
  read(root, 'NOTICE.txt'),
  `The typeface B612 (SIL Open Font License 1.1)\n\n${read(root, 'src', 'fonts', 'OFL.txt')}`,
  `The typefaces that visitors can choose (SIL Open Font License 1.1, as above)\n\n${makers.join('\n')}`,
  `The packages\n\n${read(root, 'dist', 'website', '3rdpartylicenses.txt')}`,
];
writeFileSync(join(site, 'licences.txt'), parts.join(`\n\n${line}\n\n`) + '\n');
