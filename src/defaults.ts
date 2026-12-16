/** The size limits both commands hold the docs to. */
export interface LimitSettings {
  /** Largest agent doc page, in KB: skills servers and file tools refuse or truncate larger reads. */
  pageLimitKb: number;
  /** Line count past which a page must open with a contents list linking each `##` heading. */
  contentsAfterLines: number;
  /** Largest llms.txt, in KB, before the export index moves out of it into generated pages. */
  llmsLimitKb: number;
}

/** The limits the agent docs standard sets. */
export const LIMIT_DEFAULTS: Readonly<LimitSettings> = Object.freeze({
  pageLimitKb: 25,
  contentsAfterLines: 100,
  llmsLimitKb: 25,
});

/** Where the docs and the source they index are found. */
export interface LayoutSettings {
  /** The agent-facing pages, relative to the package root; `docsDir` in `_agents/llms.json` replaces it. */
  docsDir: string;
  /** Heading of the llms.txt section that lists the pages sitting directly in the docs folder. */
  topLevelSection: string;
  /** Folder under the docs folder that receives the export index when llms.txt would be too large. */
  exportsFolder: string;
  /** The skill a package ships for its consumers: a folder holding `SKILL.md` and the files it routes to. */
  skillDir: string;
  /** Build output that `exports` targets point into. */
  outDir: string;
  /** Folders a dual build puts under `outDir`, one per module format, which `src/` does not have. */
  formatFolders: readonly string[];
  /** Source folder an `exports` target maps back to. */
  sourceDir: string;
}

/** The layout the agent docs standard and the cubicecho build use. */
export const LAYOUT_DEFAULTS: Readonly<LayoutSettings> = Object.freeze({
  docsDir: '_agents/docs',
  topLevelSection: 'Docs',
  exportsFolder: 'exports',
  skillDir: 'skill',
  outDir: 'dist',
  formatFolders: Object.freeze(['esm', 'cjs']),
  sourceDir: 'src',
});
