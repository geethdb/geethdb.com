---
description: Vector search is often a trade of accuracy for speed. How geethdb finds the exact ten nearest of a million in 7.8 ms, and where a graph index is still faster.
date: 2026-12-29
shape: likeness
field: mild
---
# The ten nearest of a million, with none missed

Models turn texts and pictures into long lists of numbers, and things that are alike get lists that are close to each other. To find what is similar, you look for the nearest ones. The honest way is to compare with all of them, and that has a reputation for being slow. So most vector indexes give up a little: they find nearly all of the nearest, nearly always.

We wanted to know how far the honest way can go.

## A short form that knows its own error

A vector of 128 numbers takes 512 bytes. The index of geethdb also keeps a short form, with one byte for each number. That is a quarter of the size, and processors compare bytes quickly.

A short form is off by a little, of course. The trick is that each one says by how much. When the index is made, geethdb measures how far the short form is from its vector and writes that number beside it.

With it, the distance to the short form tells something certain about the real vector: it cannot be nearer than this, nor farther than that.

1. Go through all short forms, on all cores, and note the two bounds of each.
2. Take the tenth smallest of the upper bounds. The ten nearest cannot be farther away than this.
3. Whoever has a lower bound beyond it is out, for certain.
4. Read the few that are left in full, and compare them exactly.

Nothing is guessed at any step. The answer is the same as if all million had been compared in full.

## How fast that is

| The 10 nearest of 1,000,000 (SIFT, 128 numbers) | Found | Middle time |
|---|---|---|
| geethdb, exact | 100% | 7.8 ms |
| geethdb, `APPROX` | 99.5% | 1.5 ms |
| FAISS, exact, on one core | 100% | 53.9 ms |
| FAISS, graph (HNSW32), 128 wide | 99.1% | 0.6 ms |

geethdb uses all cores for a single search if they are free, and FAISS has one here, as is usual in this comparison. With 16 programs asking at once, FAISS gives up to three times as many exact answers.

## When nearly all is enough

`APPROX` is for those who ask thousands of times each second. The index sorts the vectors into cells of similar ones, and looks into the nearest cells first.

The usual question is how many cells to look into, and it is usually left to you. geethdb watches instead whether further cells still bring anything better, and stops when they do not. An easy question ends early, and a hard one goes on for longer.

## Where others are faster

A graph index such as HNSW is faster than `APPROX`: up to three times on these vectors. It is a different trade. The graph took 31 seconds to make instead of 8. And FAISS is a library inside of a program, while an index of geethdb is a part of the database: it changes in the same transaction as the record, on an encrypted drive.

If you need the last tenth of a millisecond, use a graph. If you want the right answer and a million vectors or so, you may not need to give anything up. [Benchmarks](/docs/benchmarks/) has all the figures, also those that do not flatter us, and the script to repeat them. [Search](/docs/search/#exact-or-quick) shows how to write one.
