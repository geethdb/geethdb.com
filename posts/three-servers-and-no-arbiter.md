---
description: Why three computers are the smallest number that can survive one failure by themselves, why two are not enough, and why geethdb has no arbiter.
date: 2026-12-29
shape: copies
field: cool
---
# Three servers, and no arbiter

Two computers keep the same data. One of them stops answering. Should the other one take over?

It cannot know. Perhaps the first one is broken. Perhaps it is fine, still takes orders, and only the cable between the two has come loose. If the second one takes over then, there are two databases that both believe to be the right one, and by the evening they no longer agree.

## Most of them decide

The way out is to let a majority decide. With three members, two are most of them. If one falls silent, the other two can still reach each other, and they know something important: the third one, wherever it is, cannot find a majority without them. So they can safely go on, and it cannot.

| Members | Vote | Can fail at the same time |
|---|---|---|
| 2 | 1 | the one that does not vote |
| 3 | 3 | one |
| 5 | 5 | two |

This is also why geethdb lets only one of two members vote. The second is a copy, and if the first one fails, a person decides.

## What an arbiter is, and why there is none

Some databases save the cost of a third copy with an arbiter: a small computer that has a vote and no data. The vote is there when it is needed. The data is not.

Imagine that one of the two with data fails. The other one and the arbiter are a majority, so work goes on. But every change is now on a single drive, although everybody believes to have a set of three. If that drive goes as well, the changes of the last hours are gone.

In geethdb, whoever votes has all the data. A change is only confirmed when more than half of the voters have it on their drives. Any majority that can choose a new primary therefore has at least one member that knows this change, and only somebody who knows it can win.

## What it looks like from outside

The primary fails. After one to two seconds without a sign of life, the others choose a new one, and requests wait for that long. A program that was sending a change at that very moment is told that the outcome is not known, instead of being told something wrong.

We tried this in a simulator, with 40,000 lives of replica sets in which computers fail and networks fall apart, and by killing real programs while others were writing. No confirmed change was lost. What we have not done yet is to run it for months on several real computers, and we say so wherever it matters.

[Replicas](/docs/replicas/) shows how to start a set: one command on the first computer, and one invitation for each of the others.
