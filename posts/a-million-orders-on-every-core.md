---
description: How geethdb uses every core for one question and still says the same thing each time, and the slow comparison that hid in plain sight.
date: 2026-12-29
shape: bars
field: deep
---
# A million orders, and every core at work

Add up a million orders for each city. Until this week, geethdb did that the way a careful clerk would: one order after the other, on one core of the processor. The other 31 threads of our test computer had nothing to do.

Now they all help. That sounds simple, and most of it is. Two parts were not.

## Cut the table, not the answer

A table in geethdb is sorted by its key. So it can be cut into about 128 stretches. Every thread takes one, checks the conditions, finds partners in other tables, adds up what it sees, and comes back for the next. At the end, the parts are put together.

The trouble is in the putting together. Computers round when they add numbers with a decimal point in the usual way, and a different order rounds differently. If the fastest thread came first, the same question could give 1204.35 now and 1204.3500000000001 later. Nobody would lose money over it. But two copies of a database would no longer agree, and no test could tell a rounding from a mistake.

So there are two rules:

1. **Where the cuts are depends only on the data,** never on how many threads there are or how busy they are.
2. **The parts are put together in the order of the table,** whoever finished first.

The answer is then the same on a laptop with 4 cores and on a server with 64, down to the last digit.

## The five largest

Some questions need less work than they seem to. For the five largest orders of a million, nobody has to sort a million. Each thread keeps its best five and forgets the rest.

It should have been quick. With decimals it was. With floats it took five times as long, even on all cores.

The reason was one comparison. geethdb compares numbers exactly, also a whole number with a decimal, or a decimal with a float. To be certain, it wrote both out digit by digit and compared the digits. That is always right. It is also what it did for two plain floats, which the processor can compare in a single step. A million times.

The slow way is still there, for the rare pairs that need it. All others now take a short cut, and a test compares the two on hundreds of thousands of pairs: very large ones, very small ones, neighbors, and those that are not a number at all.

## What came out

One million orders and 50,000 customers, encrypted on the drive, asked over the network by a program on the same computer:

| | Before | Now | SQLite |
|---|---|---|---|
| Sum of all orders above 500 | 1,180 ms | 22 ms | 51 ms |
| Sum for each of 8 cities | 553 ms | 35 ms | 366 ms |
| Sum for each customer, the best 5 | 1,397 ms | 237 ms | 352 ms |
| The 5 largest orders | 13,730 ms | 28 ms | 48 ms |
| Join with the customers, sum for each age | 1,401 ms | 115 ms | 443 ms |

SQLite is a fine database, and it uses one core for a question. It runs inside of the program that asks, with everything in memory. It also loads a million rows in about a second, and geethdb needs twelve, because each part has to be safe on an encrypted drive before the next one comes.

## When it does not help

- **Small tables.** Below about a megabyte, one thread is done before the others have begun.
- **One record by its key.** There is nothing to share.
- **Many programs at once.** The cores are shared among the questions that run at the same time.

You do not have to switch anything on. `EXPLAIN` in front of a query says how it will be done, and [Benchmarks](/docs/benchmarks/#whole-tables) has the figures and the script to repeat them.
