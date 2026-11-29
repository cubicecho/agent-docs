import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LLMS_FILE, PACKAGE_NAME } from '../consts.ts';
import { isJsonObject } from '../core/json.ts';
import type { PackageManifest } from '../core/package-manifest.ts';

/** npm lifecycle scripts that run before `npm publish` and `npm pack` build the tarball. */
const PACK_SCRIPTS = ['prepack', 'prepublishOnly'];

/** The semantic-release plugin that runs shell commands at each release step. */
export const EXEC_PLUGIN = '@semantic-release/exec';

/** The prepack script a failing check suggests. */
export const PREPACK_SUGGESTION = '"prepack": "npm run build && agent-docs llms"';

/** The plugin entry a failing haxelib check suggests. */
export const EXEC_SUGGESTION = `["${EXEC_PLUGIN}", { "prepareCmd": "npx -y ${PACKAGE_NAME} llms" }]`;

/**
 * Whether a shell command writes llms.txt: `agent-docs llms` without `--check` or `--stdout`.
 *
 * @param command - A script or command line.
 * @param isSelf - The package being checked is this one, whose scripts run its own `bin.js` or `bin.ts`.
 * @returns True when one of its commands writes llms.txt.
 */
export function writesLlms(command: string, isSelf = false): boolean {
  const runner = isSelf ? /(agent-docs(@\S*)?|\bbin\.[jt]s)\s+llms\b/ : /agent-docs(@\S*)?\s+llms\b/;
  return command.split(/&&|\|\||;|\n/).some((part) => runner.test(part) && /--(check|stdout)\b/.test(part) === false);
}

/**
 * Whether an npm script writes llms.txt, following `npm run <name>` into the scripts it calls.
 *
 * @param scripts - package.json `scripts`.
 * @param name - The script to start from.
 * @param isSelf - Passed to {@link writesLlms}.
 * @param seen - Scripts already followed, so a loop ends; appended to in place.
 * @returns True when the script, or one it runs, writes llms.txt.
 */
function scriptWritesLlms(
  scripts: Record<string, string>,
  name: string,
  isSelf: boolean,
  seen: Set<string> = new Set(),
): boolean {
  const command = scripts[name];
  if (command === undefined || seen.has(name)) {
    return false;
  }
  seen.add(name);
  if (writesLlms(command, isSelf)) {
    return true;
  }
  const called = [...command.matchAll(/npm run(?:-script)? ([\w:.-]+)/g)].map((match) => match[1]);
  return called.some((next) => next !== undefined && scriptWritesLlms(scripts, next, isSelf, seen));
}

/**
 * Whether npm regenerates llms.txt each time it packs the package.
 *
 * @param manifest - The package manifest.
 * @returns True when `prepack` or `prepublishOnly` writes llms.txt, directly or through `npm run`.
 */
export function npmGeneratesLlms(manifest: PackageManifest): boolean {
  const isSelf = manifest.name === PACKAGE_NAME;
  return PACK_SCRIPTS.some((name) => scriptWritesLlms(manifest.scripts, name, isSelf));
}

/**
 * Whether a semantic-release plugin list writes llms.txt before `beforePlugin` runs its prepare step.
 *
 * @param plugins - The `plugins` list of a release config.
 * @param beforeIndex - Index of the plugin that must find llms.txt on disk.
 * @returns True when an earlier `@semantic-release/exec` entry's `prepareCmd` writes llms.txt.
 */
export function releaseGeneratesLlms(plugins: readonly unknown[], beforeIndex: number): boolean {
  return plugins.slice(0, beforeIndex).some((plugin) => {
    if (Array.isArray(plugin) === false || plugin[0] !== EXEC_PLUGIN || isJsonObject(plugin[1]) === false) {
      return false;
    }
    const command = plugin[1].prepareCmd;
    return typeof command === 'string' && writesLlms(command);
  });
}

/**
 * Whether the repo's root `.gitignore` ignores llms.txt.
 *
 * @param root - Package root.
 * @returns True for a `llms.txt` or `/llms.txt` line.
 */
export function ignoresLlms(root: string): boolean {
  const path = join(root, '.gitignore');
  if (existsSync(path) === false) {
    return false;
  }
  return readFileSync(path, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .some((line) => line === LLMS_FILE || line === `/${LLMS_FILE}`);
}
