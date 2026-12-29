---
description: Retrieval-augmented generation inside of a database. geethdb compares every quote of the AI with the stored text, word for word, before it becomes a source.
date: 2026-12-29
shape: documents
field: hot
---
# An AI answer that you can check

Ask an AI about your own documents, and it answers fluently, whether it knows or not. Giving it the right passages first helps a lot. This is called retrieval-augmented generation, or RAG. But one question stays open: does the text really say that?

## Finding the passages

In geethdb, the texts are in the database already, so a question is a query:

```sql
ASK guides 'What happens if the primary fails?' TITLE title
```

First comes a search, by words and, if you like, by vectors. The texts that it finds are divided into passages, which end after a sentence or a paragraph, and the best of them are chosen. You can see them without asking any AI at all:

```sql
EXPLAIN ASK guides 'What happens if the primary fails?' TITLE title
```

This is the first thing to try when an answer is poor. If the right passage is not in the list, no model could have found the answer in it.

## Checking the quotes

The AI gets the question and these passages, and has to quote the sentences that it relies on. Then geethdb does something that needs no intelligence at all: it compares each quote with the text in the database, character by character.

- If the sentence is there, the quote becomes a source, with its record, its field and its place in the text.
- If it is not, it is left out, and `wrong_quotes` counts it.

A model can still misunderstand a sentence. This check proves that the sentence exists, not that it was understood. But it turns "trust me" into "look here", and looking takes a second.

If no text has anything to do with the question, the answer is empty and the AI is not asked. That is cheaper, and more honest than a guess.

## Keeping the AI outside

geethdb talks to no AI by itself. It starts a program that you name, hands it one line of JSON, and reads the reply. A program for Claude comes with the download, and one for another model is a few lines of Python.

Whoever starts the server also says which collections may be read for this. A query cannot change that. So a clever question, or a sentence hidden in a document, does not open the drawer with the salaries. The AI can write an answer, and nothing else: it has no way to change a record.

[Answers from your texts](/docs/answers/) shows how to set it up.
