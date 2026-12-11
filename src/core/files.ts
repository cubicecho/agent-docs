import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';

/**
 * Every `.md` file under a folder, in the order llms.txt lists them.
 *
 * @param root - Package root.
 * @param dir - Folder relative to the root, with `/` separators.
 * @returns Paths relative to the root, with `/` separators; empty when the folder is absent.
 *
 * @remarks
 * Each folder's entries are sorted by name and a subfolder's files sit where its name sorts, so a `01-` prefix
 * sets a page's place.
 */
export function markdownFiles(root: string, dir: string): string[] {
  const full = join(root, dir);
  if (existsSync(full) === false) {
    return [];
  }
  return readdirSync(full, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.name.endsWith('.md') && (entry.isFile() || entry.isSymbolicLink()))
    .map((entry) => posix.join(dir, relative(full, join(entry.parentPath, entry.name)).split(sep).join('/')))
    .sort(compareWalkOrder);
}

/**
 * Orders two `/`-separated paths the way {@link markdownFiles} walks them.
 *
 * @param a - First path.
 * @param b - Second path.
 * @returns Negative when `a` comes first, positive when `b` does, 0 when equal.
 */
export function compareWalkOrder(a: string, b: string): number {
  const left = a.split('/');
  const right = b.split('/');
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) {
      return left[i] < right[i] ? -1 : 1;
    }
  }
  return left.length - right.length;
}

/**
 * Whether any `.ts` file sits anywhere under a folder.
 *
 * @param root - Package root.
 * @param dir - Folder relative to the root.
 * @returns false when the folder is absent.
 */
export function hasTypeScript(root: string, dir: string): boolean {
  const full = join(root, dir);
  if (existsSync(full) === false) {
    return false;
  }
  return readdirSync(full).some((entry) => {
    const path = `${dir}/${entry}`;
    if (statSync(join(root, path)).isDirectory()) {
      return entry !== 'node_modules' && hasTypeScript(root, path);
    }
    return /\.(ts|tsx|mts)$/.test(entry) && entry.endsWith('.d.ts') === false;
  });
}
