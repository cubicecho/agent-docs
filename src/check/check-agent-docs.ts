import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { BYTES_PER_KB, LLMS_FILE, POINTER_LINE, POINTER_TEXT } from '../consts.ts';
import { loadLlmsConfig } from '../core/config.ts';
import { AgentDocsError } from '../core/errors.ts';
import { markdownFiles } from '../core/files.ts';
import { isJsonObject, readJsonFile } from '../core/json.ts';
import { type PackageManifest, readPackageManifest } from '../core/package-manifest.ts';
import { LIMIT_DEFAULTS, type LimitSettings } from '../defaults.ts';
import { type Heading, headings, links } from '../markdown/anchors.ts';
import {
  EXEC_PLUGIN,
  EXEC_SUGGESTION,
  ignoresLlms,
  npmGeneratesLlms,
  PREPACK_SUGGESTION,
  releaseGeneratesLlms,
  tracksLlms,
} from './generation.ts';
import { retiredWordProblems } from './retired-words.ts';
import { findSkills, skillProblems } from './skills.ts';

/** What {@link checkAgentDocs} found. */
export interface CheckResult {
  /** One line per problem, each saying what to change; empty when the package meets the standard. */
  problems: string[];
  /** How many pages the docs folder holds. */
  pageCount: number;
  /** How many skills the repo holds: the shipped one and those in `.claude/skills/` or `.agents/skills/`. */
  skillCount: number;
}

const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const LICENSE_FILE = /^(LICEN[CS]E|COPYING)(\.|$)/i;
/** The heading level of a page's sections. */
const SECTION_LEVEL = 2;
/** The anchors of headings a contents list goes by. */
const CONTENTS_ANCHORS = ['contents', 'table-of-contents', 'on-this-page'];
const HAXELIB_PLUGIN = 'semantic-release-haxelib';
/** Files whose relative links are checked, beside the pages. */
const LINKED_FILES = [LLMS_FILE, 'README.md', 'AGENTS.md'];

/**
 * Checks a package against the agent documentation standard, changing nothing.
 *
 * @param root - Package root.
 * @param overrides - Limits to change, for a test or an unusual repo.
 * @returns The problems found and the page count.
 *
 * @remarks
 * The rules: pages within `pageLimitKb`, a contents list on a page over `contentsAfterLines`, relative links that
 * resolve inside the repo (README has none but `#anchor`s), the README's hidden pointer, CLAUDE.md as a link to
 * AGENTS.md, no hidden `.agents/`, a LICENSE and the right `files` for a published package, the
 * semantic-release-haxelib file list, llms.txt generated when the package is packed and kept out of git, no doc
 * using a word the domain model retired, and skills that load and ship. A private workspace root is held to the
 * repo-level rules only.
 */
export function checkAgentDocs(root: string, overrides: Partial<LimitSettings> = {}): CheckResult {
  const limits = { ...LIMIT_DEFAULTS, ...overrides };
  const problems: string[] = [];
  const setup = readSetup(root, problems);
  if (setup === undefined) {
    return { problems, pageCount: 0, skillCount: 0 };
  }
  const { docsDir, isWorkspaceRoot, pages } = setup;
  const skills = findSkills(root);
  if (pages.length === 0 && isWorkspaceRoot === false) {
    problems.push(`${docsDir}/ has no pages: write the agent docs there, starting with 01-install.md.`);
  }
  problems.push(
    ...pageProblems(root, pages, limits),
    ...linkProblems(root, [...new Set([...pages, ...skills.markdown])], isWorkspaceRoot),
    ...repoProblems(root, isWorkspaceRoot),
    ...packageProblems(root, docsDir, skills.shipped),
    ...haxelibProblems(root, pages),
    ...generationProblems(root),
    ...retiredWordProblems(root, [...pages, ...skills.markdown]),
    ...skillProblems(root, skills, limits.pageLimitKb, pages),
  );
  return { problems, pageCount: pages.length, skillCount: skills.skillFiles.length };
}

/**
 * Reads what every rule needs: the docs folder, its pages and whether this is a workspace root.
 *
 * @param root - Package root.
 * @param problems - Receives a line when a config file can't be read; appended to in place.
 * @returns The setup, or undefined when llms.json or package.json can't be read.
 */
function readSetup(
  root: string,
  problems: string[],
): { docsDir: string; isWorkspaceRoot: boolean; pages: string[] } | undefined {
  try {
    const { docsDir } = loadLlmsConfig(root);
    const isWorkspaceRoot = readPackageManifest(root)?.isWorkspaceRoot ?? false;
    const pages = markdownFiles(root, docsDir).map((path) => join(root, path));
    return { docsDir, isWorkspaceRoot, pages };
  } catch (error) {
    if (error instanceof AgentDocsError) {
      problems.push(...error.problems);
      return undefined;
    }
    throw error;
  }
}

/**
 * A path as messages show it.
 *
 * @param root - Package root.
 * @param path - Absolute path.
 * @returns The path relative to the root, or `.` for the root itself.
 */
function shown(root: string, path: string): string {
  return relative(root, path) || '.';
}

/**
 * Rules 1 and 2: page size, and a contents list on a long page.
 *
 * @param root - Package root.
 * @param pages - Absolute page paths.
 * @param limits - The size limits.
 * @returns One line per page over a limit.
 */
function pageProblems(root: string, pages: readonly string[], limits: LimitSettings): string[] {
  const { pageLimitKb, contentsAfterLines } = limits;
  return pages.flatMap((page) => {
    const text = readFileSync(page, 'utf8');
    const found: string[] = [];
    const size = Buffer.byteLength(text);
    if (size > pageLimitKb * BYTES_PER_KB) {
      found.push(
        `${shown(root, page)} is ${Math.round(size / BYTES_PER_KB)} KB, over ${pageLimitKb} KB: split it by task.`,
      );
    }
    const lineCount = text.split('\n').length;
    if (lineCount > contentsAfterLines) {
      const { top, sections } = contentsOf(text);
      const missing = sections.filter((anchor) => top.includes(`(#${anchor})`) === false);
      if (missing.length > 0) {
        const anchors = missing.map((anchor) => `#${anchor}`).join(', ');
        found.push(
          `${shown(root, page)} is ${lineCount} lines; its contents list lacks ${anchors}: list each "##" heading above the first one.`,
        );
      }
    }
    return found;
  });
}

/**
 * Where a page's contents list is, and what it has to list.
 *
 * @param text - The page.
 * @returns The text above the first section, and each section's anchor. A contents list's own heading, when it comes
 * first, is not a section.
 */
function contentsOf(text: string): { top: string; sections: string[] } {
  const lines = text.split('\n');
  const sections = headings(text).filter((heading) => heading.level === SECTION_LEVEL);
  const above = (heading: Heading | undefined): string => lines.slice(0, heading?.line ?? lines.length).join('\n');
  const hasOwnHeading = sections.length > 0 && CONTENTS_ANCHORS.includes(sections[0].anchor);
  if (hasOwnHeading === false) {
    return { top: sections.length === 0 ? '' : above(sections[0]), sections: sections.map((h) => h.anchor) };
  }
  return { top: above(sections[1]), sections: sections.slice(1).map((h) => h.anchor) };
}

/**
 * Rule 3: every relative link resolves inside the repo, and the README has none but anchors.
 *
 * @param root - Package root.
 * @param pages - Absolute paths of the pages and the skill files.
 * @param isWorkspaceRoot - A private monorepo root, whose README is read on GitHub only.
 * @returns One line per bad link.
 */
function linkProblems(root: string, pages: readonly string[], isWorkspaceRoot: boolean): string[] {
  const readme = join(root, 'README.md');
  const sources = [...pages, ...LINKED_FILES.map((file) => join(root, file)).filter((file) => existsSync(file))];
  const found: string[] = [];
  for (const file of sources) {
    for (const href of links(readFileSync(file, 'utf8'))) {
      const isAbsolute = URL_SCHEME.test(href) || href.startsWith('//');
      if (isAbsolute) {
        continue;
      }
      const [path, anchor] = href.split('#');
      const isReadmeRelative = file === readme && path !== '' && isWorkspaceRoot === false;
      if (isReadmeRelative) {
        found.push(
          `README.md links to ${href} relatively: npm and haxelib render the README away from the repo, so use an absolute URL.`,
        );
        continue;
      }
      const target = path === '' ? file : join(dirname(file), decodeURI(path));
      if (relative(root, target).startsWith('..')) {
        found.push(
          `${shown(root, file)} links to ${href}, outside the repo: it breaks on GitHub and in the package. Use an absolute URL.`,
        );
        continue;
      }
      if (existsSync(target) === false) {
        found.push(`${shown(root, file)} links to ${href}, which does not exist: fix the link or add the file.`);
        continue;
      }
      if (anchor && target.endsWith('.md')) {
        const known = new Set(headings(readFileSync(target, 'utf8')).map((h) => h.anchor));
        if (known.has(anchor) === false) {
          found.push(
            `${shown(root, file)} links to ${href}; ${shown(root, target)} has no such heading: fix the anchor or the heading.`,
          );
        }
      }
    }
  }
  return found;
}

/**
 * Rules 4 to 6: the README and its pointer, CLAUDE.md, and the hidden `.agents/` folder.
 *
 * @param root - Package root.
 * @param isWorkspaceRoot - A private monorepo root, which needs no pointer.
 * @returns One line per problem.
 */
function repoProblems(root: string, isWorkspaceRoot: boolean): string[] {
  const found: string[] = [];
  const readme = join(root, 'README.md');
  if (existsSync(readme) === false) {
    found.push('README.md is missing: write one for people, starting with the hidden pointer line.');
  } else if (isWorkspaceRoot === false && readFileSync(readme, 'utf8').includes(`<!-- ${POINTER_TEXT}`) === false) {
    found.push(`README.md lacks the hidden pointer: add ${POINTER_LINE} as its first line.`);
  }
  const claude = join(root, 'CLAUDE.md');
  if (existsSync(claude)) {
    const isLink = lstatSync(claude).isSymbolicLink();
    const importsAgents = isLink || readFileSync(claude, 'utf8').includes('@AGENTS.md');
    if (importsAgents === false) {
      found.push('CLAUDE.md is a separate file: make it a symlink to AGENTS.md, or import it with "@AGENTS.md".');
    }
  }
  const hidden = join(root, '.agents');
  if (existsSync(hidden)) {
    const strays = readdirSync(hidden).filter((name) => name !== 'skills');
    if (strays.length > 0) {
      found.push(`.agents/ holds ${strays.join(', ')}: move it with "git mv .agents _agents".`);
    }
  }
  return found;
}

/**
 * Rules 7 and 8: a published package ships a license, llms.txt, the pages and its skill, and never all of `_agents`.
 *
 * @param root - Package root.
 * @param docsDir - The pages' folder, which `files` must list.
 * @param skillDir - The shipped skill's folder, which `files` must list too; undefined when there is none.
 * @returns One line per problem; none for a private package.
 */
function packageProblems(root: string, docsDir: string, skillDir: string | undefined): string[] {
  const manifest = readPackageManifest(root);
  if (manifest === undefined || manifest.isPrivate) {
    return [];
  }
  const found: string[] = [];
  const hasLicense = readdirSync(root).some((name) => LICENSE_FILE.test(name));
  if (hasLicense === false) {
    found.push('No LICENSE file: the published package carries no license text. Add one.');
  }
  if (manifest.files === undefined) {
    return found;
  }
  const files = manifest.files.map((f) => f.replace(/^\.\//, '').replace(/\/$/, ''));
  const needs = skillDir === undefined ? [LLMS_FILE, docsDir] : [LLMS_FILE, docsDir, skillDir];
  for (const needed of new Set(needs)) {
    if (files.includes(needed) === false) {
      found.push(`package.json "files" lacks "${needed}", so it never ships: add it.`);
    }
  }
  if (files.includes('_agents')) {
    found.push(`package.json "files" ships all of "_agents": list "${docsDir}" instead.`);
  }
  return found;
}

/**
 * Rule 9: semantic-release-haxelib lists llms.txt and every page, every listed file exists, and LICENSE.md does.
 *
 * @param root - Package root.
 * @param pages - Absolute page paths.
 * @returns One line per problem; none unless the package has both haxelib.json and a release config.
 *
 * @remarks
 * The plugin zips the class path plus `additionalFiles`, one file per entry, and silently skips a path that doesn't
 * exist, so a page missing from the list never ships.
 */
function haxelibProblems(root: string, pages: readonly string[]): string[] {
  const release = readHaxelibRelease(root);
  if (release === undefined) {
    return [];
  }
  const { releaseFile, plugins, haxelibIndex, isJson } = release;
  const found: string[] = [];
  if (isJson === false) {
    found.push(`${releaseFile} is not JSON, so the haxelib file list can't be checked: write it as JSON.`);
  }
  const haxelib = plugins[haxelibIndex];
  if (Array.isArray(haxelib)) {
    const generates = releaseGeneratesLlms(plugins, haxelibIndex);
    const options = isJsonObject(haxelib[1]) ? haxelib[1] : {};
    const listedFiles = Array.isArray(options.additionalFiles) ? options.additionalFiles : [];
    const listed = new Set(listedFiles.filter((f) => typeof f === 'string').map((f) => f.replace(/^\.\//, '')));
    const wanted = [LLMS_FILE, ...pages.map((page) => relative(root, page).split('\\').join('/'))];
    for (const file of wanted.filter((f) => listed.has(f) === false)) {
      found.push(
        `${releaseFile} ${HAXELIB_PLUGIN} "additionalFiles" lacks "${file}", so the haxelib zip won't contain it: add it.`,
      );
    }
    // A release step writes llms.txt before the plugin zips, so a clone without it is fine.
    const isMissing = (f: string): boolean =>
      generates && f === LLMS_FILE ? false : existsSync(join(root, f)) === false;
    for (const file of [...listed].filter(isMissing)) {
      found.push(
        `${releaseFile} lists "${file}" in "additionalFiles", but it doesn't exist (the plugin skips it silently): fix or remove the entry.`,
      );
    }
  }
  if (existsSync(join(root, 'LICENSE.md')) === false) {
    found.push('LICENSE.md is missing: the haxelib zip only takes a license file by that exact name.');
  }
  return found;
}

/** A haxelib package's semantic-release config, as rules 9 and 10 read it. */
interface HaxelibRelease {
  /** `.releaserc.json` or `.releaserc`. */
  releaseFile: string;
  /** Its `plugins` list; empty when it isn't JSON. */
  plugins: unknown[];
  /** Index of the semantic-release-haxelib entry in `plugins`, or -1. */
  haxelibIndex: number;
  /** Whether the file parsed as JSON. */
  isJson: boolean;
}

/**
 * Reads the release config of a package that has haxelib.json.
 *
 * @param root - Package root.
 * @returns The config, or undefined without haxelib.json or a release config.
 */
function readHaxelibRelease(root: string): HaxelibRelease | undefined {
  const releaseFile = ['.releaserc.json', '.releaserc'].find((file) => existsSync(join(root, file)));
  if (existsSync(join(root, 'haxelib.json')) === false || releaseFile === undefined) {
    return undefined;
  }
  let release: unknown;
  let isJson = true;
  try {
    release = readJsonFile(root, releaseFile);
  } catch {
    isJson = false;
  }
  const plugins = isJsonObject(release) && Array.isArray(release.plugins) ? release.plugins : [];
  const haxelibIndex = plugins.findIndex((plugin) => Array.isArray(plugin) && plugin[0] === HAXELIB_PLUGIN);
  return { releaseFile, plugins, haxelibIndex, isJson };
}

/**
 * Rule 10: whatever packs the package writes llms.txt first, and git doesn't track it.
 *
 * @param root - Package root.
 * @returns One line per problem; none for a package nothing packs, such as one installed from git.
 *
 * @remarks
 * npm runs `prepack` (or `prepublishOnly`) before it builds the tarball, and semantic-release-haxelib zips in its
 * prepare step, so an `@semantic-release/exec` `prepareCmd` listed before it runs in time. A package installed
 * straight from the repo, such as a HACS integration, commits llms.txt instead and runs `llms --check` in CI.
 */
function generationProblems(root: string): string[] {
  const manifest = readPackageManifest(root);
  const isNpm = manifest !== undefined && manifest.isPrivate === false && shipsLlms(manifest);
  const release = readHaxelibRelease(root);
  const isHaxelib = release !== undefined && release.haxelibIndex !== -1;
  const found: string[] = [];
  if (isNpm && npmGeneratesLlms(manifest) === false) {
    found.push(
      `package.json has no prepack that writes ${LLMS_FILE}, so a publish can ship a stale one: add ${PREPACK_SUGGESTION}.`,
    );
  }
  if (isHaxelib && releaseGeneratesLlms(release.plugins, release.haxelibIndex) === false) {
    found.push(
      `${release.releaseFile} writes no ${LLMS_FILE} before ${HAXELIB_PLUGIN} zips: add ${EXEC_SUGGESTION} before it, and "${EXEC_PLUGIN}" to devDependencies.`,
    );
  }
  const isPacked = isNpm || isHaxelib;
  if (isPacked && ignoresLlms(root) === false) {
    found.push(
      `${LLMS_FILE} is generated when the package is packed, so git shouldn't track it: add it to .gitignore and run "git rm --cached ${LLMS_FILE}".`,
    );
  } else if (isPacked && tracksLlms(root)) {
    found.push(
      `${LLMS_FILE} is generated when the package is packed, but git still tracks it: run "git rm --cached ${LLMS_FILE}".`,
    );
  }
  return found;
}

/**
 * Whether a published package.json ships llms.txt: npm's default of everything, or `files` listing it.
 *
 * @param manifest - The package manifest.
 * @returns True when the tarball would hold llms.txt.
 */
function shipsLlms(manifest: PackageManifest): boolean {
  return manifest.files === undefined || manifest.files.some((f) => f.replace(/^\.\//, '') === LLMS_FILE);
}
