// Puts the licences of the packages and the typeface next to the pages: npm run build does this at the end.
// Angular writes them to a folder that is not published, but they have to come with the website.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8').trim();
const line = '='.repeat(80);
const parts = [
  read('NOTICE.txt'),
  `The typeface B612 (SIL Open Font License 1.1)\n\n${read('src', 'fonts', 'OFL.txt')}`,
  `The packages\n\n${read('dist', 'website', '3rdpartylicenses.txt')}`,
];
writeFileSync(join(root, 'dist', 'website', 'browser', 'licences.txt'), parts.join(`\n\n${line}\n\n`) + '\n');
