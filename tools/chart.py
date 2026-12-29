# Draws the sea charts of the website, as if every depth were cut out of a sheet of its own: python tools/chart.py
# It needs numpy, scipy and Pillow, and writes public/pictures and src/app/parts/soundings.ts. The pictures are kept
# in Git, so nobody needs this to build the website.
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, map_coordinates

ROOT = Path(__file__).parent.parent
SEA = '#052536 #072f43 #093a52 #0b4763 #0d5674 #11688a #1a7f9d #3199ae #5fb5bd #97cfc9 #cbe6d6'.split()
LAND = '#f4e6bf #ecd6a1 #e0c286 #d2ab6c #c09357'.split()


def linear(color):
    c = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def noise(height, width, cell, rng):
    grid = rng.standard_normal((int(height / cell) + 5, int(width / cell) + 5))
    y, x = np.mgrid[0:height, 0:width] / cell
    return map_coordinates(grid, [y + 1.5, x + 1.5], order=3)


def rough(height, width, cell, rng, times, less=.5):
    out, much, total = 0, 1, 0
    for _ in range(times):
        out = out + much * noise(height, width, cell, rng)
        total, much, cell = total + much * much, much * less, cell / 2.03
    return out / np.sqrt(total)


def floor(width, height, seed, hills):
    """Hills (x, y, width, height, how high) in heights of the picture, bent and roughened."""
    rng = np.random.default_rng(seed)
    cell = .42 * height
    bend_x, bend_y = rough(height, width, cell, rng, 4), rough(height, width, cell, rng, 4)
    y, x = np.mgrid[0:height, 0:width] / height
    x, y = x + .09 * bend_x, y + .09 * bend_y
    out = np.full((height, width), -1.0)
    for cx, cy, rx, ry, high in hills:
        out = out + high * np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
    return out + .15 * rough(height, width, .33 * height, rng, 5, .45)


def sheets(ground, levels, size=1.7):
    """Lays a sheet for every level on the ones below. The light comes from the upper left."""
    img = np.ones((*ground.shape, 3)) * linear(SEA[0])
    paper = 1 + .012 * np.random.default_rng(1).standard_normal(ground.shape)
    img *= paper[..., None]
    gy, gx = np.gradient(blur(ground, 3 * size))
    tilt = gx * -.6 + gy * -.8
    tilt /= np.abs(tilt).max() + 1e-9
    slope = np.maximum(np.hypot(*np.gradient(ground)), 1e-6)
    move = lambda a, dx, dy: np.roll(np.roll(a, int(dy * size), 0), int(dx * size), 1)
    for level, color in zip(levels, (SEA + LAND)[1:]):
        sheet = np.clip((ground - level) / slope + .5, 0, 1)
        for dx, dy, soft, dark in ((5, 7, 5, .42), (14, 20, 18, .34)):
            img *= (1 - dark * blur(move(sheet, dx, dy), soft * size) * (1 - sheet))[..., None]
        top = linear(color) * (paper + .2 * tilt)[..., None]
        top += np.clip(sheet - move(sheet, 1.2, 1.6), 0, 1)[..., None] * .2 * (1 - top)
        img = img * (1 - sheet[..., None]) + top * sheet[..., None]
    img = np.clip(img, 0, 1)
    img = np.where(img <= .0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - .055)
    return Image.fromarray((img * 255 + .5).astype(np.uint8))


def draw(name, width, height, seed, hills, shore=.12, quality=80):
    edge = 90  # Cut off, because there is nothing beyond it that could throw a shadow.
    w, h = width + 2 * edge, height + 2 * edge
    hills = [((x * height + edge) / h, (y * height + edge) / h, a * height / h, b * height / h, up) for x, y, a, b, up in hills]
    ground = floor(w, h, seed, hills)
    levels = [*np.linspace(-.93, shore, len(SEA) - 1), *np.linspace(shore + .12, shore + .95, len(LAND))]
    picture = sheets(ground, levels).crop((edge, edge, edge + width, edge + height))
    picture.save(ROOT / 'public' / 'pictures' / f'{name}.webp', quality=quality, method=6)
    return ground[edge:-edge, edge:-edge]


(ROOT / 'public' / 'pictures').mkdir(exist_ok=True)
ground = draw('hero', 2560, 1440, 7, [
    (1.62, .02, .30, .30, 2.0), (1.80, .55, .16, .34, 1.55), (1.52, 1.05, .34, .22, 1.9), (1.02, 1.04, .20, .14, .85),
    (1.02, .0, .16, .13, .75), (.55, 1.1, .4, .16, .45), (.1, .3, .25, .3, .18)])
draw('hero-tall', 900, 1500, 23, [(.02, 1.02, .24, .17, 1.9), (.62, .98, .20, .22, 1.9), (.66, .02, .12, .1, 1.0), (.0, .02, .14, .08, .7)], quality=78)
draw('strip', 2560, 560, 12, [(4.2, .1, .5, .6, 1.9), (3.5, 1.15, .5, .35, 1.2), (2.3, -.1, .6, .35, .7), (.3, 1.1, .7, .4, .5)])
draw('deep', 2560, 1100, 31, [(.1, 1.1, .6, .4, .95), (2.2, 1.15, .5, .35, 1.0), (1.2, -.05, .5, .25, .6), (2.3, .0, .35, .3, .8)], shore=.25)

rng, soundings = np.random.default_rng(5), []
for row in range(6):
    for column in range(11):
        x, y = (column + .5 + rng.uniform(-.3, .3)) / 11, (row + .5 + rng.uniform(-.3, .3)) / 6
        deep = round((-ground[int(y * 1440), int(x * 2560)] + .12) * 62)
        if deep > 10 and x > .5 and y > .042:  # not on land, and not where the words are
            soundings.append([round(x * 2560), round(y * 1440), int(deep)])
(ROOT / 'src' / 'app' / 'parts' / 'soundings.ts').write_text(
    '/** Depths on the chart of the first page: x, y and meters. Made by tools/chart.py, from the same sea floor. */\n'
    f'export const SOUNDINGS: [number, number, number][] = {json.dumps(soundings)};\n', newline='\n')
