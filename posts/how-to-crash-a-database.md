---
description: How geethdb is stopped at every single step, on a drive that forgets, lies and fills up, and why we break it on purpose to see whether the tests notice.
date: 2026-12-29
shape: failed
field: hot
---
# How to crash a database 81,062 times

When a database says that something is saved, the power may fail in the next moment, and it still has to be there. This is easy to promise and hard to check. Pulling a plug tests one moment. The one that loses your data is a different one.

So we do not wait for the moment. We try all of them.

## A drive that forgets

geethdb does not write to the drive directly. It goes through a small layer, and for the tests there is another drive behind it that only exists in memory. It behaves the way that real ones do on a bad day:

- **It forgets.** What was written but not yet confirmed can be gone after a cut, or only half of it, or the second half without the first.
- **It fills up,** at whatever step we choose.
- **It fails** to save, or to read, exactly once.
- **It is damaged:** bytes change anywhere in a file.

A test lets a database work on this drive, counts the steps, and starts again: this time the power goes at step 1. Then at step 2. Then at step 3. After each cut it opens the database again and looks. Everything that was confirmed has to be there, and nothing that was only half done.

One run of this has 81,062 cases, and takes a few minutes. With an encrypted database, there are 96,703.

## Would the tests notice?

A test that passes says little if it could not have failed. So the storage has 24 switches that only exist for tests. Each one takes out a step that keeps data safe:

- Confirm a write without waiting for the drive.
- Delete old logs before the file that replaces them is official.
- Carry on after the drive has reported an error.
- Show a change to readers before it is saved.

The tests run again with each of these faults, one at a time, and have to find it. If one of them stays unnoticed, it is the tests that are broken.

## A real kernel, and no power

A simulated drive shows what we have thought of. The system between the program and the drive has ideas of its own. So we also take the power away from whole virtual computers, with a real Linux kernel and real file systems, ext4 and xfs, while geethdb writes.

Their drive keeps what is written in a memory of its own until it is told to save it, as real drives do. A second computer writes down what geethdb had confirmed. After 264 cuts, no confirmed change was missing.

To know that this test can fail, too, we let the drive lie: it says that everything is saved, and saves nothing. Then each cut has to be found out.

## What is still open

None of this was a real computer whose real power went away. Real drives have faults of their own, and some of them do lie. That is why [geethdb drive-test](/docs/drive-test/) comes with the program. It writes to a drive of yours, you pull the plug, and it tells you whether the drive kept its word.

Until more people have done that, please keep a second copy of anything important. [Backups](/docs/backups/) go on by themselves once they are switched on.
