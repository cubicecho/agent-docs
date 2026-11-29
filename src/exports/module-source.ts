import { type DocBlock, scanSource } from './scan.ts';
import { paragraphs, summarize } from './summary.ts';

/** A top-level declaration and what its doc comment says. */
export interface Declaration {
  /** The declared name; `default` for an `export default` with no name of its own. */
  name: string;
  /** An interface or type alias. */
  isType: boolean;
  /** Declared with `export`. */
  isExported: boolean;
  /** The first sentence of its doc comment; empty when it has none. */
  summary: string;
  /** Offset of the declaration in the file. */
  offset: number;
}

/** One name in an `export { … }` or `import { … }` list. */
export interface ListedName {
  /** The name inside the module it comes from. */
  local: string;
  /** The name it goes by after `as`, or `local`. */
  exported: string;
  /** Marked `type`, on the name or the whole list. */
  isType: boolean;
}

/** The shapes of export statement this reader understands, beside declarations. */
export const ExportForm = {
  /** `export { a, type B } from '…'`, or the same list without `from`. */
  List: 'list',
  /** `export * from '…'`. */
  All: 'all',
  /** `export * as ns from '…'`. */
  Namespace: 'namespace',
} as const;
export type ExportForm = (typeof ExportForm)[keyof typeof ExportForm];

/** An export statement that is not a declaration. */
export interface ExportStatement {
  /** Which shape it has. */
  form: ExportForm;
  /** The names it exports: the list, or the one namespace name. Empty for `export *`. */
  names: ListedName[];
  /** The module it re-exports from; null for a list of the file's own names. */
  specifier: string | null;
  /** Offset of the statement in the file. */
  offset: number;
}

/** What one TypeScript file declares, exports and imports. */
export interface ModuleSource {
  /** The file's path relative to the package root. */
  file: string;
  /** Paragraphs of the file's own doc comment (a doc comment followed by a blank line); empty when absent. */
  moduleDoc: string[];
  /** Top-level declarations in order, overloads and merged declarations each listed. */
  declarations: Declaration[];
  /** Export statements in order. */
  statements: ExportStatement[];
  /** Named imports by local name. */
  imports: Map<string, { imported: string; specifier: string }>;
  /** Line numbers of `export` statements none of the patterns read. */
  unreadLines: number[];
}

const DECLARATION =
  /^(export[ \t]+)?(?:declare[ \t]+)?(default[ \t]+)?(?:abstract[ \t]+)?(?:async[ \t]+)?(function[ \t]*\*?|const|let|var|class|interface|type|enum|namespace)[ \t]+([A-Za-z_$][\w$]*)/gm;
const DEFAULT_EXPRESSION = /^export[ \t]+default\b/gm;
const LIST = /^export[ \t]+(type[ \t]+)?\{([^}]*)\}(?:\s*from\s*(['"])([^'"\n]+)\3)?/gm;
const ALL = /^export[ \t]+(?:type[ \t]+)?\*(?:\s+as\s+([\w$]+))?\s+from\s*(['"])([^'"\n]+)\2/gm;
const IMPORT = /^import[ \t]+(type[ \t]+)?\{([^}]*)\}\s*from\s*(['"])([^'"\n]+)\3/gm;
const EXPORT_KEYWORD = /^export\b/gm;
const TYPE_KINDS = new Set(['interface', 'type']);

/**
 * Reads the shape of one TypeScript module.
 *
 * @param file - The file's path relative to the package root, for messages.
 * @param source - The file's text.
 * @returns Its declarations, exports, imports and own doc comment.
 * @throws {@link AgentDocsError} If a block comment never closes.
 *
 * @remarks
 * Only top-level code at the start of a line is read, as a formatter leaves it. An `export` statement that no
 * pattern reads is reported in `unreadLines` rather than skipped, so the index never quietly drops an export.
 */
export function parseModule(file: string, source: string): ModuleSource {
  const { code, docBlocks } = scanSource(file, source);
  const declarations: Declaration[] = [];
  for (const match of code.matchAll(DECLARATION)) {
    const [, exportKeyword, defaultKeyword, kind, name] = match;
    const block = attachedBlock(source, docBlocks, match.index);
    declarations.push({
      name: defaultKeyword ? 'default' : name,
      isType: TYPE_KINDS.has(kind),
      isExported: Boolean(exportKeyword),
      summary: block ? summarize(block.body) : '',
      offset: match.index,
    });
  }
  const statements = exportStatements(code);
  const read = new Set([...declarations.map((d) => d.offset), ...statements.map((s) => s.offset)]);
  for (const match of code.matchAll(DEFAULT_EXPRESSION)) {
    const isUnread = read.has(match.index) === false;
    if (isUnread) {
      const block = attachedBlock(source, docBlocks, match.index);
      const summary = block ? summarize(block.body) : '';
      declarations.push({ name: 'default', isType: false, isExported: true, summary, offset: match.index });
      read.add(match.index);
    }
  }
  const unreadLines = [...code.matchAll(EXPORT_KEYWORD)]
    .filter((match) => read.has(match.index) === false)
    .map((match) => lineNumber(code, match.index));
  const moduleBlock = docBlocks.find((block) => isFollowedByBlankLine(source, block));
  return {
    file,
    moduleDoc: moduleBlock ? paragraphs(moduleBlock.body) : [],
    declarations: declarations.sort((a, b) => a.offset - b.offset),
    statements,
    imports: namedImports(code),
    unreadLines,
  };
}

/**
 * The `export { … }` and `export *` statements of a file.
 *
 * @param code - The file with comments blanked.
 * @returns The statements, in order.
 */
function exportStatements(code: string): ExportStatement[] {
  const statements: ExportStatement[] = [];
  for (const match of code.matchAll(LIST)) {
    const [, typeKeyword, inner, , specifier] = match;
    const names = listedNames(inner, Boolean(typeKeyword));
    statements.push({ form: ExportForm.List, names, specifier: specifier ?? null, offset: match.index });
  }
  for (const match of code.matchAll(ALL)) {
    const [, namespace, , specifier] = match;
    const names = namespace ? [{ local: namespace, exported: namespace, isType: false }] : [];
    const form = namespace ? ExportForm.Namespace : ExportForm.All;
    statements.push({ form, names, specifier, offset: match.index });
  }
  return statements.sort((a, b) => a.offset - b.offset);
}

/**
 * The names in the braces of an import or export list.
 *
 * @param inner - The text between the braces.
 * @param isTypeList - Whether the whole list is marked `type`.
 * @returns One entry per name, with its `as` rename applied.
 */
function listedNames(inner: string, isTypeList: boolean): ListedName[] {
  return inner
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '')
    .map((entry) => {
      const isType = isTypeList || entry.startsWith('type ');
      const [local, exported = local] = entry.replace(/^type\s+/, '').split(/\s+as\s+/);
      return { local, exported, isType };
    });
}

/**
 * The named imports of a file.
 *
 * @param code - The file with comments blanked.
 * @returns The imported name and module per local name.
 */
function namedImports(code: string): Map<string, { imported: string; specifier: string }> {
  const imports = new Map<string, { imported: string; specifier: string }>();
  for (const [, typeKeyword, inner, , specifier] of code.matchAll(IMPORT)) {
    for (const { local, exported } of listedNames(inner, Boolean(typeKeyword))) {
      imports.set(exported, { imported: local, specifier });
    }
  }
  return imports;
}

/**
 * The doc comment directly above a position, with no blank line between.
 *
 * @param source - The file's text.
 * @param blocks - The file's doc comments.
 * @param offset - Where the declaration starts.
 * @returns The comment, or undefined when the nearest one is separated by a blank line or by code.
 */
function attachedBlock(source: string, blocks: readonly DocBlock[], offset: number): DocBlock | undefined {
  const block = blocks.findLast((candidate) => candidate.end <= offset);
  if (block === undefined) {
    return undefined;
  }
  const between = source.slice(block.end, offset).split('\n');
  const isAttached = between.slice(1, -1).every((line) => line.trim().startsWith('//') || line.trim().startsWith('@'));
  const isOnlySpace = between[0].trim() === '' && between[between.length - 1].trim() === '';
  return isAttached && isOnlySpace ? block : undefined;
}

/**
 * Whether a doc comment is the file's own: followed by a blank line, or by nothing.
 *
 * @param source - The file's text.
 * @param block - One of its doc comments.
 * @returns true when the line after the comment is blank or the file ends.
 */
function isFollowedByBlankLine(source: string, block: DocBlock): boolean {
  const [rest = '', next] = source.slice(block.end).split('\n', 2);
  return rest.trim() === '' && (next === undefined || next.trim() === '');
}

/**
 * The 1-based line number of an offset.
 *
 * @param text - The file's text.
 * @param offset - A position in it.
 * @returns The line it is on.
 */
function lineNumber(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}
