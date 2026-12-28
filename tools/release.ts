// Writes down where the downloads of a version are: npm run release VERSION FOLDER ADDRESS
// FOLDER has the same files as the ADDRESS. Their sizes and checksums are shown on the website.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOWNLOADS } from '../src/app/release.ts';

const [version, folder, address] = process.argv.slice(2);
if (!version || !folder || !address?.startsWith('https://')) {
  console.error('npm run release VERSION FOLDER ADDRESS, and the address begins with https://');
  process.exit(1);
}
const missing = DOWNLOADS.filter((one) => !existsSync(join(folder, one.file)));
const present = DOWNLOADS.filter((one) => !missing.includes(one));
if (!present.length) {
  console.error(`None of the downloads is in ${folder}. Their names are: ${DOWNLOADS.map((one) => one.file).join(', ')}`);
  process.exit(1);
}
const files = present.map(({ file }) => {
  const bytes = readFileSync(join(folder, file));
  return { file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
});
const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const release = { address, version: version.replace(/^v/, ''), date, files };
writeFileSync(join(import.meta.dirname, '../src/app/release.json'), JSON.stringify(release, null, 2) + '\n');
console.log(`The website leads to geethdb ${release.version} at ${address} now. Commit and push it.`);
if (missing.length) console.log(`Shown as not there yet: ${missing.map((one) => one.file).join(', ')}`);
