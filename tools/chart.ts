// Draws the sea chart behind the top of the first page: node tools/chart.ts
// A made-up sea floor from a few hills, cut at each depth. It writes src/app/parts/chart.ts.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [WIDE, HIGH, STEP] = [1440, 760, 10];
const HILLS = [
  [1390, 60, 330, 250, 1.3], [1250, 700, 260, 150, 0.95], [860, 60, 190, 100, 0.36], [560, 700, 260, 100, 0.42],
  [1010, 420, 120, 90, 0.3], [180, 90, 240, 120, 0.34], [60, 620, 190, 150, 0.4], [1120, 230, 130, 70, 0.24],
];
const EDGE = 4 * STEP;
const height = (x: number, y: number): number => {
  // Everything sinks outside of the picture, so that each line comes back to where it began.
  if (x <= -EDGE || y <= -EDGE || x >= WIDE + EDGE || y >= HIGH + EDGE) return -1;
  let sum = 0.05 * Math.sin(x / 97 + y / 61) + 0.035 * Math.sin(x / 43 - y / 71) + 0.02 * Math.cos(y / 29 + x / 151);
  for (const [cx, cy, rx, ry, top] of HILLS as number[][]) {
    sum += top! * Math.exp(-(((x - cx!) / rx!) ** 2) - ((y - cy!) / ry!) ** 2);
  }
  return sum;
};

type Point = [number, number];

/** Follows the line of one height around the picture, a square at a time. */
function lines(level: number): Point[][] {
  const next = new Map<string, Point[]>();
  const key = ([x, y]: Point) => `${x.toFixed(2)},${y.toFixed(2)}`;
  const between = (a: Point, b: Point): Point => {
    const [ha, hb] = [height(...a), height(...b)];
    const part = (level - ha) / (hb - ha);
    return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
  };
  const add = (a: Point, b: Point) => {
    next.set(key(a), [...(next.get(key(a)) ?? []), b]);
    next.set(key(b), [...(next.get(key(b)) ?? []), a]);
  };
  for (let x = -EDGE; x < WIDE + EDGE; x += STEP) {
    for (let y = -EDGE; y < HIGH + EDGE; y += STEP) {
      const corners: Point[] = [[x, y], [x + STEP, y], [x + STEP, y + STEP], [x, y + STEP]];
      const cuts: Point[] = [];
      corners.forEach((corner, i) => {
        const other = corners[(i + 1) % 4]!;
        // Both squares beside an edge have to find the same point on it.
        const [a, b] = key(corner) < key(other) ? [corner, other] : [other, corner];
        if (height(...a) > level !== height(...b) > level) cuts.push(between(a, b));
      });
      for (let i = 0; i + 1 < cuts.length; i += 2) add(cuts[i]!, cuts[i + 1]!);
    }
  }
  const done = new Set<string>();
  const found: Point[][] = [];
  const starts = [...next.keys()].sort((a, b) => next.get(a)!.length - next.get(b)!.length);
  for (const start of starts) {
    if (done.has(start)) continue;
    const path: Point[] = [];
    let at: Point | undefined = start.split(',').map(Number) as Point;
    while (at) {
      path.push(at);
      done.add(key(at));
      at = next.get(key(at))!.find((p) => !done.has(key(p)));
    }
    if (path.length < 6) continue;
    if (next.get(key(path.at(-1)!))!.some((p) => key(p) === start)) path.push(path[0]!);
    found.push(path);
  }
  return found;
}

const round = (n: number): string => String(Math.round(n));
const draw = (path: Point[]): string => {
  const few = path.filter((_, i) => i % 2 === 0 || i === path.length - 1);
  return `M${few.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}`;
};
const LEVELS = [0.06, 0.13, 0.21, 0.3, 0.42, 0.56];
const DEPTHS = [50, 40, 30, 20, 10, 5];
const contours = LEVELS.map((level, i) => ({ depth: DEPTHS[i]!, d: lines(level).map(draw).join('') }));
const land = lines(0.78).map(draw).join('');

// Soundings: the depth in meters, here and there, as on a real chart.
const soundings: [number, number, number][] = [];
for (let row = 0, y = 40; y < HIGH; y += 62, row++) {
  for (let x = 30 + (row % 2) * 58; x < WIDE; x += 116) {
    const [px, py] = [x + 22 * Math.sin(y + x), y + 14 * Math.cos(x * 3 + y)];
    const h = height(px, py);
    if (h < 0.7) soundings.push([Math.round(px), Math.round(py), Math.max(2, Math.round(56 * (1 - h / 0.72) ** 1.15))]);
  }
}
writeFileSync(join(import.meta.dirname, '..', 'src', 'app', 'parts', 'chart.ts'), `// Made by tools/chart.ts
export const LAND = '${land}';
export const CONTOURS = ${JSON.stringify(contours)};
export const SOUNDINGS: [number, number, number][] = ${JSON.stringify(soundings)};
`);
console.log(`${contours.length} depths, ${soundings.length} soundings`);
