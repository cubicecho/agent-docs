#!/usr/bin/env node
/**
 * The `agent-docs` command.
 *
 * Runs in the current folder, which is the package root.
 */

import { runCli } from './cli/run.ts';

process.exitCode = runCli(process.argv.slice(2), process.cwd(), {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
});
