/**
 * How the guides look among the results of a search engine: a title with the words that people search for, and what the
 * page answers. Titles have up to 50 characters, because " · geethdb" follows, and descriptions 70 to 160. A guide that
 * is not here gets both from the overview of the docs.
 */
export const FOUND: Record<string, readonly [title: string, description: string]> = {
  'getting-started': [
    'Getting started: install it and run a first query',
    'Install geethdb on Windows, Linux or Mac, make a database, and ask the first questions in SQL and as document queries.',
  ],
  queries: [
    'SQL and document queries, indexes, transactions',
    'What geethdb understands: SQL with joins, window functions and views, document queries in the style of MongoDB, indexes, transactions and a cache.',
  ],
  search: [
    'Full-text, vector and hybrid search with SQL',
    'Find records by words, by similar vectors, by meaning, or by all of them together. How to make the indexes and write a SEARCH in geethdb.',
  ],
  answers: [
    'RAG: answers from your own texts, with quotes',
    'ASK finds the passages that answer a question and lets an AI of your choice write the answer from them. How retrieval works in geethdb.',
  ],
  jobs: [
    'Big data jobs: reduce, join, PageRank, k-means',
    'Work through whole tables in steps, like Hadoop and Spark: group, join and sort more than fits in memory, rank graphs and find clusters.',
  ],
  files: [
    'Import and export JSON and CSV',
    'Move data from MongoDB, a spreadsheet or another program into geethdb, and write everything to files that you can read without it.',
  ],
  server: [
    'Database server, TypeScript, Python and Rust',
    'Run geethdb as a server, open geeth navigator in the browser, and connect from TypeScript, JavaScript, Python and Rust over TLS.',
  ],
  api: [
    'HTTP API, WebSockets and connection string',
    'Connect to geethdb with a gt:// address, send queries as JSON over HTTP, and hear of changes over a WebSocket. With schemas for other tools.',
  ],
  users: [
    'Users, roles, two-factor sign-in and audit log',
    'Give every person and program rights of their own: passwords with codes from a phone, tokens, roles, limits, and a journal of who did what.',
  ],
  devices: [
    'Connect to a database over the internet safely',
    'With --devices-only, geethdb talks only to computers that you have invited. How to start the server, invite a computer and shut one out.',
  ],
  relay: [
    'Reach a database behind a router with a relay',
    'No open port and no address of your own? A geethdb relay on a rented computer leads others to your server, and cannot read your data.',
  ],
  backups: [
    'Encrypted backups and point-in-time recovery',
    'Save every change in a second place within a minute, undo a mistake by going back to any moment, and restore after a drive has broken.',
  ],
  replicas: [
    'Replica sets with automatic failover, no arbiter',
    'Keep the same database on three computers. If one of them fails, the others go on by themselves. How to start, use and change a replica set.',
  ],
  cluster: [
    'Database cluster: spread data over computers',
    'When the data outgrows one computer, a geethdb cluster spreads it over groups of servers. Queries, joins and indexes work across all of them.',
  ],
  encryption: [
    'Database encryption at rest and its keys',
    'geethdb encrypts the database on its drive. Where the key is kept, how to add a password, and what encryption costs in speed.',
  ],
  'drive-test': [
    'Test whether a drive survives a power cut',
    'Some drives say that data is saved while it is only in their memory. Pull the plug during this test to find out whether yours keeps its word.',
  ],
  service: [
    'Run the database server as a separate user',
    'Let geethdb run as a user of its own on Windows or Linux, so that your other programs can neither read its memory nor open its files.',
  ],
  witness: [
    'A witness against rolled-back databases',
    'A second geethdb server remembers how far your database was, and notices if somebody puts back an older copy. It never gets your data.',
  ],
  benchmarks: [
    'Benchmarks against FAISS and SQLite full text',
    'How fast geethdb searches words and vectors and finds records, how good the answers are, and how to repeat every measurement yourself.',
  ],
  'storage-format': [
    'Storage format: shards, log and files, by byte',
    'How geethdb stores data: file format 2 byte by byte, and the rules that keep every confirmed change safe when a computer stops at a bad moment.',
  ],
  security: [
    'Security model, limits and how to report a hole',
    'What geethdb promises against whom, how it keeps that, where it is weakest, and how to tell us about a vulnerability you have found.',
  ],
};
