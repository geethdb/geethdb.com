// The shapes that the records take in the film. Each shape gives every record a place, so that one can turn into the next.

/** How many records there are, and how many numbers each has: x, y, z, turn, width, height, depth, color (0 to 3). */
export const COUNT = 2800;
export const NUMBERS = 8;

export type Tile = [x: number, y: number, z: number, turn: number, width: number, height: number, depth: number, color: number];

/** The same numbers every time, so that the film and the pictures made of it are always alike. */
export function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Drum = { x?: number; y?: number; z?: number; radius: number; height: number; count: number; colors: readonly [side: number, band: number, top: number]; loose?: number };

/** A drum of three bands, the old sign for a database. `loose` pulls some records out a little. */
function drum({ x = 0, y = 0, z = 0, radius, height, count, colors, loose = 0 }: Drum, roll: () => number): Tile[] {
  const size = Math.sqrt((2 * Math.PI * radius * height + Math.PI * radius ** 2) / count) * 1.012;
  const around = Math.round((2 * Math.PI * radius) / size);
  const rows = Math.round(height / size);
  const all: Tile[] = [];
  const gap = height * 0.05;
  for (let row = 0; row < rows; row++) {
    const band = Math.floor((row / rows) * 3);
    for (let i = 0; i < around; i++) {
      const angle = ((i + (row % 2) / 2) / around) * 2 * Math.PI;
      const pulled = roll() < loose ? 0.1 + roll() * 0.5 : 0;
      const far = radius + pulled * radius * 0.45;
      const color = pulled > 0.3 ? colors[2] : band === 1 ? colors[1] : colors[0];
      const up = y - height / 2 + (row + 0.5) * size + (band - 1) * gap;
      all.push([x + Math.sin(angle) * far, up, z + Math.cos(angle) * far, angle, size * 0.9, size * 0.86, size * 0.55, color]);
    }
  }
  const top = y - height / 2 + rows * size + gap;
  for (let far = radius - size * 0.55; far > 0 && all.length < count; far -= size) {
    const many = Math.max(1, Math.round((2 * Math.PI * far) / size));
    for (let i = 0; i < many; i++) {
      const angle = (i / many) * 2 * Math.PI;
      all.push([x + Math.sin(angle) * far, top - size * 0.2, z + Math.cos(angle) * far, angle, size * 0.9, size * 0.4, size * 0.9, colors[2]]);
    }
  }
  return fit(all, count, [x, y, z]);
}

/** Exactly as many as wanted: what is too much is left out, and what is missing cannot be seen. */
function fit(all: Tile[], count: number, [x, y, z]: readonly [number, number, number] = [0, 0, 0]): Tile[] {
  while (all.length < count) all.push([x, y, z, 0, 0, 0, 0, 0]);
  return all.slice(0, count);
}

function table(): Tile[] {
  const widths = [0.22, 0.42, 0.3, 0.22, 0.34, 0.26, 0.4];
  const rows = COUNT / widths.length / 4;
  const all: Tile[] = [];
  const total = widths.reduce((sum, width) => sum + width * 4 + 0.16, 0);
  for (let row = 0; row < rows; row++) {
    const isFound = row % 11 === 5;
    let x = -total / 2;
    for (const [column, width] of widths.entries()) {
      for (let i = 0; i < 4; i++) {
        const color = row === 0 ? 2 : isFound ? 1 : column === 0 ? 3 : 0;
        const up = row === 0 ? 0.12 : isFound ? 0.42 : 0;
        all.push([x + width / 2, up, (row - rows / 2) * 0.088, 0, width * 0.93, row === 0 ? 0.2 : 0.055, 0.068, color]);
        x += width;
      }
      x += 0.16;
    }
  }
  return fit(all, COUNT);
}

function documents(roll: () => number): Tile[] {
  const all: Tile[] = [];
  for (let i = 0; i < 196; i++) {
    const [x, z] = [((i % 14) - 6.5) * 0.66, (Math.floor(i / 14) - 6.5) * 0.66];
    const up = roll() ** 2 * 1.3;
    const color = i % 17 === 4 ? 2 : 0;
    all.push([x, up, z, 0, 0.58, 0.05, 0.58, color]);
    // Fields, and lists inside of them.
    for (let part = 0; part < 3; part++) {
      const [px, pz] = [x + [-0.13, 0.15, 0.15][part]!, z + [0, -0.13, 0.13][part]!];
      const [width, depth] = part ? [0.22, 0.22] : [0.26, 0.48];
      all.push([px, up + 0.09, pz, 0, width, 0.09, depth, color ? 2 : 1]);
      const many = part ? 3 : 4;
      for (let one = 0; one < many; one++) {
        const deep = (one - (many - 1) / 2) * (depth / many);
        all.push([px, up + 0.17, pz + deep, 0, width * 0.8, 0.05 + roll() * 0.12, (depth / many) * 0.66, 3]);
      }
    }
  }
  return fit(all, COUNT);
}

function bars(): Tile[] {
  const all: Tile[] = [];
  for (const [i, high] of [34, 25, 18, 13, 10, 7, 5].entries()) {
    for (let n = 0; n < high * 25; n++) {
      const [a, b, up] = [n % 5, Math.floor(n / 5) % 5, Math.floor(n / 25)];
      all.push([(i - 3) * 1.02 + (a - 2) * 0.168, up * 0.118 + 0.05, (b - 2) * 0.168, 0, 0.152, 0.1, 0.152, i === 0 ? 2 : i % 2 ? 1 : 0]);
    }
  }
  return fit(all, COUNT);
}

function likeness(roll: () => number): Tile[] {
  const bell = () => (roll() + roll() + roll() + roll() - 2) * 1.05;
  const middles = [[0, 0, 0], [2.5, 0.9, -0.8], [-2.4, 0.7, 0.5], [1.4, -1.5, 1.2], [-1.3, -1.4, -1.3], [-0.8, 1.9, -1.2], [1.7, 1.9, 1.3], [-2.9, -0.9, -1], [3.3, -0.7, 0.6]];
  const all: Tile[] = [];
  for (let i = 0; i < COUNT; i++) {
    const [mx, my, mz] = middles[i % middles.length]! as [number, number, number];
    const wide = i % middles.length ? 0.62 : 0.8;
    const size = 0.045 + roll() * 0.055;
    all.push([mx + bell() * wide, my + bell() * wide, mz + bell() * wide, roll() * 6.28, size, size, size, [0, 1, 0, 3, 1, 3, 0, 3, 1][i % 9]!]);
  }
  // The ten nearest to a question in the middle of the first group.
  const near = all.map((tile, i) => [Math.hypot(tile[0], tile[1], tile[2]), i] as const).sort((a, b) => a[0] - b[0]).slice(0, 10);
  for (const [, i] of near) {
    const [x, y, z, turn] = all[i]!;
    all[i] = [x * 2.4, y * 2.4, z * 2.4, turn, 0.24, 0.24, 0.24, 2];
  }
  return all;
}

function copies(hasFailed: boolean, roll: () => number): Tile[] {
  const each = Math.floor(COUNT / 3);
  const places = [[0, 1.1], [-1.75, -0.95], [1.75, -0.95]] as const;
  return fit(places.flatMap(([x, z], i) => {
    const isPrimary = i === (hasFailed ? 2 : 0);
    if (hasFailed && i === 0) {
      return Array.from({ length: each }, (): Tile => {
        const [angle, far] = [roll() * 6.28, Math.sqrt(roll()) * 1.75];
        return [x + Math.sin(angle) * far, -0.93 + roll() * 0.07, z + Math.cos(angle) * far, roll() * 6.28, 0.115, 0.05, 0.1, 3];
      });
    }
    return drum({ x, z, radius: 1.02, height: 1.75, count: each, colors: isPrimary ? [0, 2, 2] : [0, 1, 0] }, roll);
  }), COUNT);
}

function groups(roll: () => number): Tile[] {
  const each = Math.floor(COUNT / 9);
  return fit(Array.from({ length: 9 }, (_, i) => {
    const angle = (Math.floor(i / 3) / 3) * 2 * Math.PI;
    const own = ((i % 3) / 3) * 2 * Math.PI + angle;
    const [x, z] = [Math.sin(angle) * 2.35 + Math.sin(own) * 0.86, Math.cos(angle) * 2.35 + Math.cos(own) * 0.86];
    const band = [1, 2, 3][Math.floor(i / 3)]!;
    return drum({ x, z, radius: 0.62, height: 1.15, count: each, colors: [0, band, i % 3 ? 0 : band] }, roll);
  }).flat(), COUNT);
}

/** What an encrypted database looks like to somebody without the key. */
function noise(roll: () => number): Tile[] {
  const all: Tile[] = [];
  for (let i = 0; i < 14 ** 3; i++) {
    const [x, y, z] = [i % 14, Math.floor(i / 14) % 14, Math.floor(i / 196)];
    all.push([(x - 6.5) * 0.225, (y - 6.5) * 0.225, (z - 6.5) * 0.225, 0, 0.212, 0.212, 0.212, Math.floor(roll() * 4)]);
  }
  return fit(all, COUNT);
}

/** The shapes in the order of the film. */
export const SHAPES: Record<string, () => Tile[]> = {
  drum: () => drum({ radius: 1.75, height: 2.9, count: COUNT, colors: [0, 1, 2], loose: 0.09 }, dice(7)),
  table: () => table(),
  documents: () => documents(dice(3)),
  bars: () => bars(),
  likeness: () => likeness(dice(11)),
  copies: () => copies(false, dice(5)),
  failed: () => copies(true, dice(5)),
  groups: () => groups(dice(9)),
  noise: () => noise(dice(13)),
};

/** From where each shape is looked at: distance, turn, height of the eye, the middle, the ground, and how dark shadows are. */
export type View = { far: number; turn: number; tilt: number; middle: number; ground: number; shade: number };
export const VIEWS: Record<keyof typeof SHAPES, View> = {
  drum: { far: 11.5, turn: 0.35, tilt: 0.42, middle: 0, ground: -1.6, shade: 0.2 },
  table: { far: 13.5, turn: -0.5, tilt: 0.72, middle: 0, ground: -0.35, shade: 0.16 },
  documents: { far: 14.5, turn: 0.7, tilt: 0.6, middle: 0.3, ground: -0.4, shade: 0.2 },
  bars: { far: 14, turn: -0.42, tilt: 0.3, middle: 1.7, ground: 0, shade: 0.3 },
  likeness: { far: 11.5, turn: 0.3, tilt: 0.12, middle: 0, ground: -3.4, shade: 0 },
  copies: { far: 12.5, turn: -0.25, tilt: 0.5, middle: 0, ground: -0.95, shade: 0.16 },
  failed: { far: 12, turn: 0.35, tilt: 0.55, middle: -0.1, ground: -0.95, shade: 0.16 },
  groups: { far: 14.5, turn: 0.9, tilt: 0.62, middle: 0, ground: -0.65, shade: 0.3 },
  noise: { far: 11, turn: 0.65, tilt: 0.45, middle: 0, ground: -1.65, shade: 0.22 },
};
