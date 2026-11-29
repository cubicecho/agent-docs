import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The path of a fixture package.
 *
 * @param name - Folder name under tests/fixtures.
 * @returns Its absolute path.
 */
export function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

/**
 * Copies a fixture package to a fresh temp folder, so a test can change it.
 *
 * @param name - Folder name under tests/fixtures.
 * @returns The copy's absolute path.
 */
export function copyFixture(name: string): string {
  const target = join(mkdtempSync(join(tmpdir(), 'agent-docs-')), name);
  cpSync(fixture(name), target, { recursive: true, verbatimSymlinks: true });
  return target;
}
