import { parseSync } from 'oxc-parser';
import { AgentDocsError } from '../core/errors.ts';
import { attachedBlock, type DocBlock, docBlocks, isFollowedByBlankLine } from './doc-blocks.ts';
import { paragraphs, summarize } from './summary.ts';

/** A top-level declaration and what its doc comment says. */
export interface Declaration {
  /** The declared name; `default` for an `export default`. */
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
  /** Named and default imports by local name; a default import's `imported` is `default`. */
  imports: Map<string, { imported: string; specifier: string }>;
  /** Line numbers of `export` statements this reader can't index, such as `export =`. */
  unreadLines: number[];
}

type Program = ReturnType<typeof parseSync>['program'];
type Statement = Program['body'][number];
type ExportNamed = Extract<Statement, { type: 'ExportNamedDeclaration' }>;
type DeclarationNode = NonNullable<ExportNamed['declaration']>;
type Specifier = ExportNamed['specifiers'][number];
type ModuleExportName = Specifier['local'];
type VariableNode = Extract<DeclarationNode, { type: 'VariableDeclaration' }>;
type BindingPattern = VariableNode['declarations'][number]['id'];

const TYPE_ONLY = 'type';
const DEFAULT_NAME = 'default';
/** Top-level statements that declare names, and whether those names are types only. */
const DECLARATION_KINDS: Readonly<Record<string, boolean>> = {
  FunctionDeclaration: false,
  TSDeclareFunction: false,
  ClassDeclaration: false,
  VariableDeclaration: false,
  TSEnumDeclaration: false,
  TSModuleDeclaration: false,
  TSInterfaceDeclaration: true,
  TSTypeAliasDeclaration: true,
};
/** Export statements outside declarations, lists and `export *`, which name nothing the index can list. */
const UNREAD_STATEMENTS = new Set(['TSExportAssignment', 'TSNamespaceExportDeclaration']);

/**
 * Reads the shape of one TypeScript module.
 *
 * @param file - The file's path relative to the package root, for the parser's language and for messages.
 * @param source - The file's text.
 * @returns Its declarations, exports, imports and own doc comment.
 * @throws {@link AgentDocsError} If the file doesn't parse.
 *
 * @remarks
 * An `export` statement that names nothing indexable (`export =`, `export import`) is reported in `unreadLines`
 * rather than skipped, so the index never quietly drops an export.
 */
export function parseModule(file: string, source: string): ModuleSource {
  const { program, comments, errors } = parseSync(file, source);
  if (errors.length > 0) {
    throw new AgentDocsError(
      errors.map((error) => {
        const line = lineNumber(source, error.labels[0]?.start ?? 0);
        return `${file}:${line} doesn't parse: ${error.message}. Fix the syntax.`;
      }),
    );
  }
  const blocks = docBlocks(comments);
  const module: ModuleSource = {
    file,
    moduleDoc: [],
    declarations: [],
    statements: [],
    imports: new Map(),
    unreadLines: [],
  };
  for (const statement of program.body) {
    readStatement(module, statement, source, blocks);
  }
  const moduleBlock = blocks.find((block) => isFollowedByBlankLine(source, block));
  module.moduleDoc = moduleBlock ? paragraphs(moduleBlock.body) : [];
  return module;
}

/**
 * Adds what one top-level statement declares, exports or imports.
 *
 * @param module - The module being read; changed in place.
 * @param statement - The statement.
 * @param source - The file's text.
 * @param blocks - The file's doc comments.
 */
function readStatement(module: ModuleSource, statement: Statement, source: string, blocks: readonly DocBlock[]): void {
  const offset = statement.start;
  const block = attachedBlock(source, blocks, offset);
  const summary = block ? summarize(block.body) : '';
  const declare = (names: readonly string[], isType: boolean, isExported: boolean): void => {
    module.declarations.push(...names.map((name) => ({ name, isType, isExported, summary, offset })));
  };
  if (UNREAD_STATEMENTS.has(statement.type)) {
    module.unreadLines.push(lineNumber(source, offset));
    return;
  }
  if (statement.type === 'ImportDeclaration') {
    readImport(module, statement);
    return;
  }
  if (statement.type === 'ExportDefaultDeclaration') {
    declare([DEFAULT_NAME], statement.declaration.type === 'TSInterfaceDeclaration', true);
    return;
  }
  if (statement.type === 'ExportAllDeclaration') {
    const specifier = statement.source.value;
    const isType = statement.exportKind === TYPE_ONLY;
    const namespace = statement.exported === null ? undefined : exportName(statement.exported);
    const names = namespace === undefined ? [] : [{ local: namespace, exported: namespace, isType }];
    const form = namespace === undefined ? ExportForm.All : ExportForm.Namespace;
    module.statements.push({ form, names, specifier, offset });
    return;
  }
  if (statement.type === 'ExportNamedDeclaration') {
    if (statement.declaration === null) {
      const isTypeList = statement.exportKind === TYPE_ONLY;
      const names = statement.specifiers.map((specifier) => listedName(specifier, isTypeList));
      module.statements.push({ form: ExportForm.List, names, specifier: statement.source?.value ?? null, offset });
      return;
    }
    const kind = DECLARATION_KINDS[statement.declaration.type];
    if (kind === undefined) {
      module.unreadLines.push(lineNumber(source, offset));
      return;
    }
    declare(declaredNames(statement.declaration), kind, true);
    return;
  }
  if (isDeclaration(statement)) {
    declare(declaredNames(statement), DECLARATION_KINDS[statement.type], false);
  }
}

/**
 * Whether a top-level statement is a declaration this reader lists.
 *
 * @param statement - Any top-level statement.
 * @returns true for the kinds in `DECLARATION_KINDS`.
 */
function isDeclaration(statement: Statement): statement is Extract<Statement, DeclarationNode> {
  return statement.type in DECLARATION_KINDS;
}

/**
 * Records the named and default imports of an `import` statement.
 *
 * @param module - The module being read; changed in place.
 * @param statement - The `import` statement.
 */
function readImport(module: ModuleSource, statement: Extract<Statement, { type: 'ImportDeclaration' }>): void {
  const specifier = statement.source.value;
  for (const entry of statement.specifiers) {
    if (entry.type === 'ImportSpecifier') {
      module.imports.set(entry.local.name, { imported: exportName(entry.imported), specifier });
    } else if (entry.type === 'ImportDefaultSpecifier') {
      module.imports.set(entry.local.name, { imported: DEFAULT_NAME, specifier });
    }
  }
}

/**
 * The names a declaration binds at the top level.
 *
 * @param declaration - A function, class, variable, enum, namespace, interface or type alias declaration.
 * @returns Its names; every name a destructuring pattern binds; none for `declare global` or `declare module '…'`.
 */
function declaredNames(declaration: DeclarationNode): string[] {
  if (declaration.type === 'VariableDeclaration') {
    return declaration.declarations.flatMap((declarator) => boundNames(declarator.id));
  }
  if (declaration.type === 'TSModuleDeclaration') {
    const isNamed = declaration.global === false && declaration.id.type === 'Identifier';
    return isNamed && 'name' in declaration.id ? [declaration.id.name] : [];
  }
  if (declaration.type === 'TSImportEqualsDeclaration') {
    return [];
  }
  return declaration.id === null ? [] : [declaration.id.name];
}

/**
 * The names a binding pattern introduces.
 *
 * @param pattern - An identifier, or an object or array pattern.
 * @returns Every identifier it binds, in order.
 */
function boundNames(pattern: BindingPattern): string[] {
  if (pattern.type === 'Identifier') {
    return [pattern.name];
  }
  if (pattern.type === 'AssignmentPattern') {
    return boundNames(pattern.left);
  }
  if (pattern.type === 'ObjectPattern') {
    return pattern.properties.flatMap((property) =>
      property.type === 'RestElement' ? boundNames(property.argument) : boundNames(property.value),
    );
  }
  return pattern.elements.flatMap((element) => {
    if (element === null) {
      return [];
    }
    return element.type === 'RestElement' ? boundNames(element.argument) : boundNames(element);
  });
}

/**
 * One entry of an `export { … }` list.
 *
 * @param specifier - The entry.
 * @param isTypeList - Whether the whole list is marked `type`.
 * @returns Its local and exported names, and whether it is type-only.
 */
function listedName(specifier: Specifier, isTypeList: boolean): ListedName {
  const isType = isTypeList || specifier.exportKind === TYPE_ONLY;
  return { local: exportName(specifier.local), exported: exportName(specifier.exported), isType };
}

/**
 * The text of a name in an import or export list, which may be a string literal.
 *
 * @param node - An identifier or string literal.
 * @returns The name.
 */
function exportName(node: ModuleExportName): string {
  return node.type === 'Literal' ? node.value : node.name;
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
