// Runs the tests, and shows on GitHub's page of the run which ones have failed and why: node tools/tell.ts

import { run } from 'node:test';
import { spec } from 'node:test/reporters';

const files = ['test/website.test.ts'];
const events = run({ files });
events.on('test:fail', ({ name, details }) => {
  process.exitCode = 1;
  const { cause, message } = details.error as Error & { cause?: Error };
  // GitHub takes a message as one line, with these signs for the others.
  const text = `${name}: ${cause?.message ?? message}`.slice(0, 1500);
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${text.replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '%0A')}`);
});
events.compose(spec).pipe(process.stdout);
