import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LLMS_COMMAND } from '../consts.ts';
import type { LlmsPlan } from './plan.ts';

/**
 * Writes a plan's files and deletes the export pages it no longer generates.
 *
 * @param root - Package root.
 * @param plan - What {@link planLlms} worked out for the same root.
 */
export function writeLlms(root: string, plan: LlmsPlan): void {
  for (const { path, content } of plan.files) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  for (const path of plan.obsolete) {
    rmSync(join(root, path), { force: true });
  }
}

/**
 * Compares a plan with the files on disk, for CI.
 *
 * @param root - Package root.
 * @param plan - What {@link planLlms} worked out for the same root.
 * @returns One line per file that is missing, differs, or should have been deleted; empty when all match.
 */
export function findStaleFiles(root: string, plan: LlmsPlan): string[] {
  const stale = plan.files
    .filter(({ path, content }) => {
      const full = join(root, path);
      return existsSync(full) === false || readFileSync(full, 'utf8') !== content;
    })
    .map(({ path }) => `${path} is stale or missing: run "${LLMS_COMMAND}" and commit it.`);
  const leftover = plan.obsolete.map(
    (path) => `${path} is no longer generated: run "${LLMS_COMMAND}" to delete it, and commit that.`,
  );
  return [...stale, ...leftover];
}
