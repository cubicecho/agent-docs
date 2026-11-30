import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isJsonObject } from '../core/json.ts';
import { LAYOUT_DEFAULTS } from '../defaults.ts';

/** One package.json `exports` entry, traced to the source file it is built from. */
export interface EntryPoint {
  /** The subpath as written in `exports`: `.` or `./mdns`. */
  subpath: string;
  /** What a consumer imports: the package name plus the subpath. */
  importPath: string;
  /** The entry's source file, relative to the package root, with `/` separators. */
  source: string;
}

/** The entry points found, and the entries that point at no source. */
export interface EntryPointScan {
  /** Entries traced to a source file, in `exports` order. */
  entries: EntryPoint[];
  /** One line per entry whose target has no source file. */
  problems: string[];
}

const { formatFolders, outDir, sourceDir } = LAYOUT_DEFAULTS;
/** Conditions read for an entry's file, most telling first. */
const TARGET_CONDITIONS = ['types', 'import', 'default', 'node', 'require'];
const BUILT_EXTENSION = /\.(d\.ts|d\.mts|js|mjs)$/;
const SOURCE_EXTENSION = /\.(ts|mts|tsx)$/;
const SOURCE_EXTENSIONS = ['.ts', '.mts', '.tsx'];

/**
 * Maps each package.json `exports` entry back to its source file.
 *
 * @param root - Package root.
 * @param packageName - The package's name, for the import paths.
 * @param exportsField - package.json `exports` as written; undefined when absent.
 * @returns The entries, and a problem for each that points into the build at a file `src/` lacks.
 *
 * @remarks
 * A `types` or `import` target in `dist/` maps to the same path in `src/` with a `.ts` extension, less an `esm/` or
 * `cjs/` folder that `src/` does not have. Without
 * `exports`, `src/index.ts` is the one entry when it exists. Wildcard subpaths and non-code targets (JSON, CSS)
 * are left out, since they name no module to read.
 */
export function findEntryPoints(root: string, packageName: string, exportsField: unknown): EntryPointScan {
  if (exportsField === undefined) {
    const fallback = `${sourceDir}/index.ts`;
    const hasFallback = existsSync(join(root, fallback));
    const entries = hasFallback ? [{ subpath: '.', importPath: packageName, source: fallback }] : [];
    return { entries, problems: [] };
  }
  const entries: EntryPoint[] = [];
  const problems: string[] = [];
  for (const [subpath, value] of subpathEntries(exportsField)) {
    const target = pickTarget(value);
    const isIndexable = target !== undefined && subpath.includes('*') === false && isCodeTarget(target);
    if (isIndexable === false) {
      continue;
    }
    const importPath = subpath === '.' ? packageName : `${packageName}${subpath.slice(1)}`;
    const source = sourceFor(root, target);
    if (source === undefined) {
      const expected = expectedSource(target);
      problems.push(
        `package.json exports["${subpath}"] points at ${target}, but ${expected} does not exist: build it from ${sourceDir}/, or set "exports": false in _agents/llms.json.`,
      );
      continue;
    }
    entries.push({ subpath, importPath, source });
  }
  return { entries, problems };
}

/**
 * The subpath map of an `exports` field, whichever of its shapes it has.
 *
 * @param exportsField - package.json `exports`.
 * @returns `[subpath, value]` pairs; a bare string or a conditions object is the `.` entry.
 */
function subpathEntries(exportsField: unknown): [string, unknown][] {
  if (isJsonObject(exportsField) === false) {
    return [['.', exportsField]];
  }
  const keys = Object.keys(exportsField);
  const isSubpathMap = keys.length > 0 && keys.every((key) => key.startsWith('.'));
  return isSubpathMap ? Object.entries(exportsField) : [['.', exportsField]];
}

/**
 * The file an `exports` value resolves to, through nested conditions.
 *
 * @param value - One entry's value.
 * @returns The first file path found under the preferred conditions; undefined for `null` or an empty object.
 */
function pickTarget(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(pickTarget).find((target) => target !== undefined);
  }
  if (isJsonObject(value) === false) {
    return undefined;
  }
  const preferred = TARGET_CONDITIONS.filter((condition) => condition in value);
  const others = Object.keys(value).filter((condition) => TARGET_CONDITIONS.includes(condition) === false);
  return [...preferred, ...others].map((condition) => pickTarget(value[condition])).find((t) => t !== undefined);
}

/**
 * Whether a target names a module, built or source.
 *
 * @param target - A path from `exports`.
 * @returns true for `.js`, `.mjs`, `.d.ts` and TypeScript files.
 */
function isCodeTarget(target: string): boolean {
  return BUILT_EXTENSION.test(target) || SOURCE_EXTENSION.test(target);
}

/**
 * The source path a target maps to before checking it exists.
 *
 * @param target - A path from `exports`.
 * @returns The `src/…/x.ts` path, relative to the root.
 */
function expectedSource(target: string): string {
  const path = target.replace(/^\.\//, '');
  if (SOURCE_EXTENSION.test(path) && BUILT_EXTENSION.test(path) === false) {
    return path;
  }
  const inSource = path.startsWith(`${outDir}/`) ? `${sourceDir}/${path.slice(outDir.length + 1)}` : path;
  return `${inSource.replace(BUILT_EXTENSION, '')}.ts`;
}

/**
 * The existing source file a target maps to.
 *
 * @param root - Package root.
 * @param target - A path from `exports`.
 * @returns The path relative to the root, or undefined when no candidate exists.
 */
function sourceFor(root: string, target: string): string | undefined {
  const expected = expectedSource(target);
  const formatPrefix = formatFolders.map((folder) => `${sourceDir}/${folder}/`).find((p) => expected.startsWith(p));
  const unprefixed = formatPrefix === undefined ? [] : [`${sourceDir}/${expected.slice(formatPrefix.length)}`];
  const candidates = [expected, ...unprefixed].flatMap((path) => {
    const stem = path.replace(SOURCE_EXTENSION, '');
    return [path, ...SOURCE_EXTENSIONS.map((extension) => `${stem}${extension}`)];
  });
  return candidates.find((candidate) => existsSync(join(root, candidate)));
}
