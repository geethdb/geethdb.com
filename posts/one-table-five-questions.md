---
description: The same few orders as SQL rows, as documents, as a job over everything, as a search and as an answer with quotes, without copying them anywhere.
date: 2026-12-29
shape: table
field: cool
---
# One table, five ways to ask

Many projects end up with four databases. The orders are in one for SQL, the product pages in one for documents, a third one searches them, and once a night a job copies everything into a fourth to add it up. Each copy is a little older than the last, and somebody has to look after the copying.

geethdb began with the opposite idea: keep the data once, and let every kind of question come to it. Here is one small shop, asked in five ways. All of the answers below are real.

## As SQL

Who has spent the most?

```sql
SELECT u.name, count(*) AS orders, sum(o.total) AS spent
FROM users u JOIN orders o ON o.user_id = u.id
GROUP BY u.name
ORDER BY spent DESC
```

```
name   orders  spent
-----  ------  -----
Ada         2  84.40
Bob         2  61.90
Grace       1  12.25
```

The totals are decimals, not floating point numbers. 84.40 is 84.40, down to the last digit.

## As documents

The same orders, for a program that thinks in documents:

```js
db.orders.find({total: {$gt: 40}}, {item: 1, total: 1})
  .sort({total: -1})
```

```
{item: "Compass", total: 64.50}
{item: "Lantern", total: 42.00}
```

Nothing was converted for this. A row is stored as a document from the start, so both languages become the same plan inside of the engine, and one engine runs it. That is also why an index made in SQL makes a document query faster.

## As a job

SQL is good at finding a few records. A report over all of them is another kind of work: read everything, on every core, and add it up in steps.

```sql
FROM orders
| JOIN users u ON u.id = user_id
| REDUCE sum(total) AS spent BY u.city AS city
| SORT BY spent DESC
```

```
city    spent
------  -----
Porto   96.65
Bergen  61.90
```

What does not fit into memory goes to files for a while. In a cluster, each group of servers does the first part of the work on its own data. [Jobs](/docs/jobs/) can also rank pages by the links between them, and sort records into groups that are alike.

## As a search

People do not type queries. They type words, and want the best fit first:

```sql
SEARCH guides FOR 'primary member' SHOW title, score
```

A search can go by words, by vectors that a model has made, or by both. It sees a change as soon as it is saved, because the index is a part of the same transaction. There is no second system that has to catch up. [Search](/docs/search/) tells more.

## As a question

The last one sounds like something a person would ask:

```sql
ASK guides 'What happens if the primary fails?' TITLE title
```

geethdb finds the passages that fit, and gives only those to an AI of your choice. The answer comes back with quotes, and [each quote is compared with the text in the database](/blog/an-answer-you-can-check/) before it counts as a source.

## What this costs

One engine for everything is not the fastest at everything. A library that only searches vectors, inside of your own program, can beat it, and [our benchmarks](/docs/benchmarks/) say where. What you get in return is that there is one place for the data, one backup, one list of users, and no night in which the copies did not match.

You can try all five in a few minutes: [Getting started](/docs/getting-started/).
