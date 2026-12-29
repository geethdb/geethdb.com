---
description: A server got 27 times slower once its memory was full. The cause was one missing line in the cache, and a benchmark that hung for eight hours led to it.
date: 2026-12-29
shape: noise
field: deep
---
# The cache that threw out the newest

While we were writing our [benchmarks](/docs/benchmarks/), one run did not end. It had been going for eight hours when we looked at it. The reason was dull: the library that we compared with had run out of memory, and our script was still waiting for its answer.

But the logs of that night showed something else. An exact search among a million vectors should take about 8 ms. In a server whose memory was full, it took 224.

## What a cache does

A database keeps the pages that it has read in memory, because the drive is slower. When the memory is full, something has to go, ideally whatever nobody will want soon.

geethdb does this with an old and simple method, the clock. All pages stand in a ring, and a hand points at one of them. Whoever reads a page leaves a mark on it. When there is no room, the hand moves around the ring:

- A page with a mark loses the mark and may stay for another round.
- A page without one has to go.

So what is read often stays, and what nobody reads any more goes after a round or two.

## What ours did

To take a page out of the ring quickly, geethdb moves the last page into the empty place. That saves moving all the others.

Now look at which page is the last one: the one that has just come in. It was moved to exactly where the hand was pointing. The next time that room was needed, the hand looked at this page first. It was new, nobody had read it a second time yet, so it had no mark, and it had to go. The next new page took its place, and was the next to go.

The hand never moved on. Thousands of pages of an old table stood in the ring, untouched and safe, while everything that the server really needed went through a single spot.

The repair is one line. After a page has gone, the hand takes a step:

```
self.hand += 1;
```

## The difference

| 1,000,000 vectors, memory full | Before | After |
|---|---|---|
| Exact search | 224 ms | 8.4 ms |
| Search with `APPROX` | 8.5 ms | 1.2 ms |

## Why no test had noticed

Every answer was right, all along. A cache that keeps the wrong things is not wrong, only slow, and only when the memory is full and the work has moved on from one table to another. Our tests looked at each of these alone.

Now there is one for both together: fill the cache with a table that is read often, then read another one again and again, and expect all of it to be there. It fails without the line above. We made sure of that by taking the line out.

There are two things we take from this. Measure a system when it is full, not when it is fresh. And when a benchmark hangs, read all of its log before you kill it.
