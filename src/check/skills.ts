import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BYTES_PER_KB, CLIENT_SKILL_DIRS, SKILL_FILE } from '../consts.ts';
import { markdownFiles } from '../core/files.ts';
import { LAYOUT_DEFAULTS } from '../defaults.ts';
import { frontmatter } from '../markdown/frontmatter.ts';

/** The Agent Skills format's rule for a skill name: lower-case letters, digits and single hyphens. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The longest skill name the Agent Skills format allows. */
const SKILL_NAME_MAX = 64;

/** The skills a repo holds, as rule 12 and the link rule read them. */
export interface RepoSkills {
  /** The shipped skill's folder, relative to the root, when it holds `SKILL.md`. */
  shipped: string | undefined;
  /** Every `SKILL.md`, shipped and in-repo, as absolute paths. */
  skillFiles: string[];
  /** Every markdown file in a skill folder, as absolute paths: the files whose links are checked. */
  markdown: string[];
}

/**
 * Finds the shipped skill (`skill/` by default) and the in-repo skills a client loads (`.claude/skills/<name>/`,
 * `.agents/skills/<name>/`).
 *
 * @param root - Package root.
 * @returns What it found; empty lists when the repo has no skill.
 */
export function findSkills(root: string): RepoSkills {
  const { skillDir } = LAYOUT_DEFAULTS;
  const shipped = existsSync(join(root, skillDir, SKILL_FILE)) ? skillDir : undefined;
  const clientFolders = CLIENT_SKILL_DIRS.flatMap((dir) => subfolders(root, dir));
  const folders = shipped === undefined ? clientFolders : [shipped, ...clientFolders];
  const skillFiles = folders.map((folder) => join(root, folder, SKILL_FILE)).filter((file) => existsSync(file));
  const markdown = folders.flatMap((folder) => markdownFiles(root, folder).map((path) => join(root, path)));
  return { shipped, skillFiles, markdown };
}

/**
 * The folders directly inside a folder.
 *
 * @param root - Package root.
 * @param dir - Folder relative to the root.
 * @returns Paths relative to the root; empty when the folder is absent.
 */
function subfolders(root: string, dir: string): string[] {
  const full = join(root, dir);
  if (existsSync(full) === false) {
    return [];
  }
  return readdirSync(full)
    .filter((name) => statSync(join(full, name)).isDirectory())
    .sort()
    .map((name) => `${dir}/${name}`);
}

/**
 * Rule 12: each skill has the frontmatter clients load it by, and the files a skill server hands over stay small.
 *
 * @param root - Package root.
 * @param skills - The repo's skills, from {@link findSkills}.
 * @param pageLimitKb - The page size limit, which skill files share.
 * @param pages - Absolute page paths, whose size rule 1 already checks.
 * @returns One line per problem; none for a repo without skills.
 *
 * @remarks
 * `SKILL.md` opens with a `---` block holding `name` and `description`. The name is lower-case letters, digits and
 * hyphens, at most 64 characters, and an in-repo skill's name is its folder's, which is how a client finds it. The
 * description has no length limit here: a skills server ranks on it, so a long one is deliberate.
 */
export function skillProblems(
  root: string,
  skills: RepoSkills,
  pageLimitKb: number,
  pages: readonly string[],
): string[] {
  const found: string[] = [];
  for (const file of skills.skillFiles) {
    const shown = relative(root, file);
    const fields = frontmatter(readFileSync(file, 'utf8'));
    if (fields === undefined) {
      found.push(`${shown} has no frontmatter: open it with a "---" block holding "name" and "description".`);
      continue;
    }
    const name = fields.name ?? '';
    const folder = relative(root, join(file, '..'));
    const isClientSkill = folder !== skills.shipped;
    const folderName = folder.split('/').at(-1) ?? '';
    if (name === '') {
      found.push(`${shown} has no "name" in its frontmatter: add the skill's name.`);
    } else if (SKILL_NAME.test(name) === false || name.length > SKILL_NAME_MAX) {
      found.push(
        `${shown} is named "${name}": use lower-case letters, digits and single hyphens, at most ${SKILL_NAME_MAX} characters.`,
      );
    } else if (isClientSkill && name !== folderName) {
      found.push(`${shown} is named "${name}" in ${folder}/: rename the folder or the skill so the two match.`);
    }
    if ((fields.description ?? '') === '') {
      found.push(`${shown} has no "description" in its frontmatter: say what the skill does and when to load it.`);
    }
  }
  const unsized = skills.markdown.filter((file) => pages.includes(file) === false);
  for (const file of unsized) {
    const size = Buffer.byteLength(readFileSync(file, 'utf8'));
    if (size > pageLimitKb * BYTES_PER_KB) {
      found.push(
        `${relative(root, file)} is ${Math.round(size / BYTES_PER_KB)} KB, over ${pageLimitKb} KB: split it into topic files SKILL.md routes to.`,
      );
    }
  }
  return found;
}
