import release from './release.json' with { type: 'json' };

/** What there is to download. `npm run release` writes release.json. */
export type File = { file: string; bytes: number; sha256: string };
export const VERSION: string = release.version;
export const DATE: string = release.date;
const FILES: File[] = release.files;

export const GITHUB = 'https://github.com/geethdb/docs';
/** Whether the real files are online. Without an address, the buttons lead to the placeholders in public/files. */
export const READY = release.address !== '';
const FOLDER = READY ? release.address.replace(/\/*$/, '/') : 'files/';
/** The same folder for commands, which need the whole address. */
export const FULL_FOLDER = READY ? FOLDER : `https://geethdb.com/${FOLDER}`;
export const SUMS = `${FOLDER}SHA256SUMS`;

export type System = 'windows' | 'mac' | 'linux';
export type Download = {
  system: System;
  name: string;
  chip: string;
  file: string;
  link: string;
  bytes: number;
  sha256: string;
  /** Not every system has its file from the first day on. */
  there: boolean;
};

const made = (system: System, name: string, chip: string, file: string): Download => {
  const known = FILES.find((f) => f.file === file);
  const there = !READY || known !== undefined;
  return { system, name, chip, file, link: FOLDER + file, bytes: known?.bytes ?? 0, sha256: known?.sha256 ?? '', there };
};

export const DOWNLOADS: Download[] = [
  made('windows', 'Windows', '10 and 11, 64 bit', 'geethdb-windows-x64.zip'),
  made('linux', 'Linux', 'Intel and AMD, 64 bit', 'geethdb-linux-x64.tar.gz'),
  made('linux', 'Linux', 'ARM, 64 bit', 'geethdb-linux-arm64.tar.gz'),
  made('mac', 'Mac', 'Apple chip, from M1', 'geethdb-mac-arm64.tar.gz'),
  made('mac', 'Mac', 'Intel chip', 'geethdb-mac-x64.tar.gz'),
];

export const NAMES: Record<System, string> = { windows: 'Windows', mac: 'Mac', linux: 'Linux' };

/** The system of whoever reads this, if the browser tells. Phones have none that geethdb runs on. */
export function systemOf(browser: string): System | null {
  if (/android|iphone|ipad|mobile/i.test(browser)) return null;
  if (/windows/i.test(browser)) return 'windows';
  if (/mac os/i.test(browser)) return 'mac';
  return /linux/i.test(browser) ? 'linux' : null;
}
