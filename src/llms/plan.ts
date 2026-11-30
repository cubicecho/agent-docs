import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BYTES_PER_KB, GENERATED_MARKER, LLMS_FILE, PACKAGE_NAME } from '../consts.ts';
import { type LlmsConfig, loadLlmsConfig } from '../core/config.ts';
import { AgentDocsError } from '../core/errors.ts';
import { compareWalkOrder, hasTypeScript, markdownFiles } from '../core/files.ts';
import { type PackageManifest, readPackageManifest } from '../core/package-manifest.ts';
import { LAYOUT_DEFAULTS, LIMIT_DEFAULTS, type LimitSettings } from '../defaults.ts';
import { findEntryPoints } from '../exports/entry-points.ts';
import { buildExportIndex, type EntryIndex, type IndexedExport } from '../exports/export-index.ts';
import { describePage } from '../markdown/page.ts';
import { packageIdentity } from './identity.ts';

/** What {@link planLlms} reads. */
export interface LlmsOptions {
  /** Package root: where package.json and llms.txt are. */
  root: string;
  /** Adds a `Base URL:` line, for a copy served from a site. */
  baseUrl?: string;
  /** Limits to change, for a test or an unusual repo. */
  limits?: Partial<LimitSettings>;
}

/** One file the plan writes. */
export interface GeneratedFile {
  /** Path relative to the package root, with `/` separators. */
  path: string;
  /** The whole file. */
  content: string;
}

/** Where the export index went. */
export const ExportPlacement = {
  /** The package has no TypeScript source, or `"exports": false` turned the index off. */
  None: 'none',
  /** One `##` section per entry point, inside llms.txt. */
  Inline: 'inline',
  /** One generated page per entry point under the docs folder, which llms.txt links like any other page. */
  Pages: 'pages',
} as const;
export type ExportPlacement = (typeof ExportPlacement)[keyof typeof ExportPlacement];

/** Everything one run of `llms` writes, before anything is written. */
export interface LlmsPlan {
  /** llms.txt first, then any generated export pages. */
  files: GeneratedFile[];
  /** Export pages a previous run generated that this one no longer does. */
  obsolete: string[];
  /** Where the export index went. */
  placement: ExportPlacement;
  /** Exports that have no doc comment, as `name (import path)`. */
  undocumented: string[];
}

/** A page llms.txt links to, from disk or generated. */
interface Page {
  path: string;
  text: string;
}

const { exportsFolder, sourceDir, topLevelSection } = LAYOUT_DEFAULTS;
/** Stands in for a ` (part N of M)` title suffix while a page's parts are still being counted. */
const PART_SUFFIX_ROOM = ' (part 99 of 99)';

/**
 * Works out llms.txt, and the export pages when there are any, without writing anything.
 *
 * @param options - The package root, and an optional base URL and limits.
 * @returns The files to write and the ones to delete.
 * @throws {@link AgentDocsError} With one line per problem: a page with no title or summary, a missing manifest
 * field, an export that can't be traced, or a result over the size limit.
 *
 * @remarks
 * Each page in the docs folder becomes one link, under `## Docs` or a section named after its subfolder. When the
 * package has TypeScript in `src/`, each package.json `exports` entry adds a `## Exports: <import path>` section.
 * If that would take llms.txt over `llmsLimitKb`, the sections become generated pages in `<docsDir>/exports/`
 * instead, and llms.txt links them.
 */
export function planLlms(options: LlmsOptions): LlmsPlan {
  const { root, baseUrl } = options;
  const { llmsLimitKb, pageLimitKb } = { ...LIMIT_DEFAULTS, ...options.limits };
  const config = loadLlmsConfig(root);
  const manifest = readPackageManifest(root);
  const identity = packageIdentity(root, config);
  const entries = exportIndexFor(root, config, manifest);
  const generatedDir = `${config.docsDir}/${exportsFolder}`;
  const { pages, previouslyGenerated } = readPages(root, config, generatedDir, entries.length > 0);
  const hasExports = entries.length > 0;
  const intro = introLines(identity.title, config.docsDir, hasExports, manifest);
  const head = [`# ${identity.title}`, '', `> ${identity.summary}`, ''];
  if (baseUrl) {
    head.push(`Base URL: ${baseUrl}`, '');
  }
  head.push(...intro);
  const render = (linked: readonly Page[], inline: readonly EntryIndex[]): string => {
    const out = [...head, ...pageSections(linked, config)];
    for (const entry of inline) {
      out.push(`## ${entryTitle(entry)}`, '', ...(entry.summary ? [entry.summary, ''] : []), ...exportLines(entry), '');
    }
    if (config.extra) {
      out.push(config.extra.trim(), '');
    }
    return out.join('\n');
  };
  const limitBytes = llmsLimitKb * BYTES_PER_KB;
  const inlined = render(pages, entries);
  const fitsInline = Buffer.byteLength(inlined) <= limitBytes;
  const undocumented = entries.flatMap((entry) =>
    entry.exports.filter((e) => e.summary === '').map((e) => `${e.name} (${entry.importPath})`),
  );
  if (hasExports === false || fitsInline) {
    return {
      files: [{ path: LLMS_FILE, content: inlined }],
      obsolete: previouslyGenerated,
      placement: hasExports ? ExportPlacement.Inline : ExportPlacement.None,
      undocumented,
    };
  }
  const pageLimitBytes = pageLimitKb * BYTES_PER_KB;
  const generated = entries.flatMap((entry, index) => entryPages(entry, generatedDir, index + 1, pageLimitBytes));
  const problems = generated.flatMap((page) => {
    const clashes = pages.some((existing) => existing.path === page.path);
    const size = Buffer.byteLength(page.text);
    return [
      ...(clashes
        ? [`${page.path} was written by hand, where the export index goes: move it out of ${generatedDir}/.`]
        : []),
      ...(size > pageLimitBytes
        ? [
            `${page.path} would be ${Math.round(size / BYTES_PER_KB)} KB, over ${pageLimitKb} KB: shorten the first sentence of its longest doc comments.`,
          ]
        : []),
    ];
  });
  const linked = [...pages, ...generated].sort((a, b) => compareWalkOrder(a.path, b.path));
  const content = render(linked, []);
  const size = Buffer.byteLength(content);
  if (size > limitBytes) {
    problems.push(
      `${LLMS_FILE} would be ${Math.round(size / BYTES_PER_KB)} KB, over ${llmsLimitKb} KB even with the export index on its own pages: shorten the page summaries or merge small pages.`,
    );
  }
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  const generatedPaths = new Set(generated.map((page) => page.path));
  return {
    files: [{ path: LLMS_FILE, content }, ...generated.map((page) => ({ path: page.path, content: page.text }))],
    obsolete: previouslyGenerated.filter((path) => generatedPaths.has(path) === false),
    placement: ExportPlacement.Pages,
    undocumented,
  };
}

/**
 * The export index, when the package has TypeScript source and the config leaves it on.
 *
 * @param root - Package root.
 * @param config - `_agents/llms.json`.
 * @param manifest - package.json, if any.
 * @returns One index per entry point; empty when there is nothing to index.
 * @throws {@link AgentDocsError} If an entry point or a re-export can't be traced to its source.
 */
function exportIndexFor(root: string, config: LlmsConfig, manifest: PackageManifest | undefined): EntryIndex[] {
  const isIndexed = config.exports && manifest?.name !== undefined && hasTypeScript(root, sourceDir);
  if (isIndexed === false || manifest?.name === undefined) {
    return [];
  }
  const { entries, problems } = findEntryPoints(root, manifest.name, manifest.exports);
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  return buildExportIndex(root, entries);
}

/**
 * The pages on disk, apart from the export pages a previous run generated.
 *
 * @param root - Package root.
 * @param config - `_agents/llms.json`, for the docs folder.
 * @param generatedDir - Where generated export pages live.
 * @param mayBeEmpty - Whether a missing docs folder is allowed, as it is when the export index fills llms.txt.
 * @returns The hand-written pages and the paths of the generated ones.
 * @throws {@link AgentDocsError} If the docs folder is missing and nothing else would fill llms.txt.
 */
function readPages(
  root: string,
  config: LlmsConfig,
  generatedDir: string,
  mayBeEmpty: boolean,
): { pages: Page[]; previouslyGenerated: string[] } {
  const paths = markdownFiles(root, config.docsDir);
  const isMissing = paths.length === 0 && mayBeEmpty === false;
  if (isMissing) {
    throw new AgentDocsError([`${config.docsDir}/ has no pages: write the agent docs there first.`]);
  }
  const pages: Page[] = [];
  const previouslyGenerated: string[] = [];
  for (const path of paths) {
    const text = readFileSync(join(root, path), 'utf8');
    const isGenerated = path.startsWith(`${generatedDir}/`) && text.startsWith(GENERATED_MARKER);
    if (isGenerated) {
      previouslyGenerated.push(path);
    } else {
      pages.push({ path, text });
    }
  }
  return { pages, previouslyGenerated };
}

/**
 * The `##` sections that link the pages: top-level pages under `## Docs`, each subfolder under its own heading.
 *
 * @param pages - Pages in walk order.
 * @param config - `_agents/llms.json`, for the docs folder and the section names.
 * @returns The lines, each section followed by a blank line.
 * @throws {@link AgentDocsError} With a line for each page that has no title or no summary.
 */
function pageSections(pages: readonly Page[], config: LlmsConfig): string[] {
  const sections = new Map<string, string[]>();
  const problems: string[] = [];
  for (const { path, text } of pages) {
    const folders = path
      .slice(config.docsDir.length + 1)
      .split('/')
      .slice(0, -1);
    const heading = folders.length > 0 ? folderHeading(folders[0], config) : topLevelSection;
    try {
      const { title, note } = describePage(path, text);
      sections.set(heading, [...(sections.get(heading) ?? []), `- [${title}](${path}): ${note}`]);
    } catch (error) {
      if (error instanceof AgentDocsError) {
        problems.push(...error.problems);
      } else {
        throw error;
      }
    }
  }
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  return [...sections].flatMap(([heading, links]) => [`## ${heading}`, '', ...links, '']);
}

/**
 * Turns a folder name into a heading: `getting-started` → `Getting started`.
 *
 * @param folder - The subfolder's name.
 * @param config - `_agents/llms.json`, whose `sections` names win.
 * @returns The heading text.
 */
function folderHeading(folder: string, config: LlmsConfig): string {
  const named = config.sections[folder];
  if (named) {
    return named;
  }
  const words = folder.replace(/^\d+[-_]/, '').replace(/[-_]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The paragraph under the summary that says what llms.txt indexes and where it comes from.
 *
 * @param title - The package's title.
 * @param docsDir - The docs folder.
 * @param hasExports - Whether the export index is part of it.
 * @param manifest - package.json, for the Node range and peers.
 * @returns The lines, each paragraph followed by a blank line.
 */
function introLines(
  title: string,
  docsDir: string,
  hasExports: boolean,
  manifest: PackageManifest | undefined,
): string[] {
  if (hasExports === false) {
    return [
      `Agent-facing docs for ${title}, one task or concept per page. Generated from ${docsDir}/ by ${PACKAGE_NAME}; edit the pages, not this file.`,
      '',
    ];
  }
  const lines = [
    `Agent-facing docs for ${title}: one task or concept per page, then what each package.json "exports" entry exports. Generated from ${docsDir}/ and the doc comments in ${sourceDir}/ by ${PACKAGE_NAME}; edit those, not this file.`,
    '',
  ];
  const requirements: string[] = [];
  if (manifest?.nodeRange) {
    requirements.push(`Requires Node ${manifest.nodeRange}.`);
  }
  const peers = (manifest?.peers ?? []).map(
    (peer) => `\`${peer.name}\` ${peer.range}${peer.isOptional ? ' (optional)' : ''}`,
  );
  if (peers.length > 0) {
    requirements.push(`Peer dependencies: ${peers.join(', ')}.`);
  }
  if (requirements.length > 0) {
    lines.push(requirements.join(' '), '');
  }
  return lines;
}

/**
 * The heading an entry point's exports go under.
 *
 * @param entry - One entry's index.
 * @returns `Exports: <import path>`.
 */
function entryTitle(entry: EntryIndex): string {
  return `Exports: ${entry.importPath}`;
}

/**
 * One list line per export, then one per package the entry re-exports from.
 *
 * @param entry - One entry's index.
 * @returns The lines.
 */
function exportLines(entry: EntryIndex): string[] {
  const own = entry.exports.map(exportLine);
  const foreign = entry.foreign.map((item) => {
    const names = item.names.includes('*') ? 'everything it exports' : item.names.map((n) => `\`${n}\``).join(', ');
    return `- Re-exported unchanged from \`${item.specifier}\`, which documents them: ${names}.`;
  });
  return [...own, ...foreign];
}

/**
 * The list line of one export.
 *
 * @param item - The export.
 * @returns Its name, and its summary when it has one.
 */
function exportLine(item: IndexedExport): string {
  const label = item.isType ? `\`${item.name}\` (type)` : `\`${item.name}\``;
  return item.summary ? `- ${label}: ${item.summary}` : `- ${label}`;
}

/**
 * What tells one part of a split entry from another: the folders its exports are declared in.
 *
 * @param sources - The files the part's exports are declared in.
 * @returns A sentence naming each folder of `src/` once, or each file that sits directly in it; empty for none.
 */
function partNote(sources: readonly string[]): string {
  const places = sources.map((source) => {
    const segments = source.split('/');
    const isInFolder = segments.length > 2;
    return isInFolder ? segments.slice(0, 2).join('/') : source;
  });
  const unique = [...new Set(places)].map((place) => `\`${place}\``);
  return unique.length > 0 ? `This part: ${unique.join(', ')}.` : '';
}

/**
 * The file name stem of an entry's generated page.
 *
 * @param entry - One entry's index.
 * @returns `index` for the root entry, else the subpath with `/` turned to `-`.
 */
function entryFileStem(entry: EntryIndex): string {
  const subpath = entry.importPath.split('/').slice(entry.importPath.startsWith('@') ? 2 : 1);
  return subpath.length === 0 ? 'index' : subpath.join('-').replace(/[^\w.-]+/g, '-');
}

/**
 * The generated pages for one entry point: one page, or numbered parts when one would pass the page limit.
 *
 * @param entry - One entry's index.
 * @param generatedDir - Where generated pages go.
 * @param position - The entry's 1-based place in `exports`, which prefixes its file names.
 * @param limitBytes - The largest a page may be.
 * @returns The pages, each starting with the generated marker.
 */
function entryPages(entry: EntryIndex, generatedDir: string, position: number, limitBytes: number): Page[] {
  const stem = `${generatedDir}/${String(position).padStart(2, '0')}-${entryFileStem(entry)}`;
  const summary = entry.summary || `What \`${entry.importPath}\` exports, with the first sentence of each doc comment.`;
  const lines = exportLines(entry);
  const page = (title: string, pageLines: readonly string[], note = ''): string =>
    [
      `${GENERATED_MARKER} from ${entry.source}; edit its doc comments, not this page. -->`,
      `# ${title}`,
      '',
      note ? `${summary} ${note}` : summary,
      '',
      ...pageLines,
      '',
    ].join('\n');
  const whole = page(entryTitle(entry), lines);
  if (Buffer.byteLength(whole) <= limitBytes) {
    return [{ path: `${stem}.md`, text: whole }];
  }
  // The lines past the exports are re-exports from other packages, which have no source here.
  const noteFor = (from: number, to: number): string => partNote(entry.exports.slice(from, to).map((e) => e.source));
  const starts = [0];
  for (let index = 1; index < lines.length; index += 1) {
    const start = starts[starts.length - 1];
    const candidate = page(
      `${entryTitle(entry)}${PART_SUFFIX_ROOM}`,
      lines.slice(start, index + 1),
      noteFor(start, index + 1),
    );
    if (Buffer.byteLength(candidate) > limitBytes) {
      starts.push(index);
    }
  }
  if (starts.length === 1) {
    return [{ path: `${stem}.md`, text: whole }];
  }
  return starts.map((start, index) => {
    const end = starts[index + 1] ?? lines.length;
    const title = `${entryTitle(entry)} (part ${index + 1} of ${starts.length})`;
    return { path: `${stem}-${index + 1}.md`, text: page(title, lines.slice(start, end), noteFor(start, end)) };
  });
}
