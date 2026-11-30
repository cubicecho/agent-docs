import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { AgentDocsError } from '../core/errors.ts';
import type { EntryPoint } from './entry-points.ts';
import { ExportForm, type ModuleSource, parseModule } from './module-source.ts';
import { plainText } from './summary.ts';

/** One name an entry point exports, as the index lists it. */
export interface IndexedExport {
  /** The name a consumer imports. */
  name: string;
  /** Importable as a type only. */
  isType: boolean;
  /** The first sentence of its doc comment; empty when it has none. */
  summary: string;
  /** The file that declares it, relative to the package root. */
  source: string;
}

/** Names an entry re-exports from another package, which that package documents. */
export interface ForeignReExport {
  /** The package specifier. */
  specifier: string;
  /** The names, or `*` for `export * from`. */
  names: string[];
}

/** What one entry point exports, ready to render. */
export interface EntryIndex {
  /** What a consumer imports. */
  importPath: string;
  /** The entry's source file, relative to the package root. */
  source: string;
  /** The first paragraph of the entry file's own doc comment; empty when it has none. */
  summary: string;
  /** Its exports from this package's source, in source order. */
  exports: IndexedExport[];
  /** Its re-exports from other packages, one entry per package. */
  foreign: ForeignReExport[];
}

/** A name traced to its declaration. */
interface Described {
  isType: boolean;
  summary: string;
  /** The file that declares it, relative to the package root. */
  source: string;
}

/** A name traced out of this package, which documents it elsewhere. */
interface Foreign {
  /** The package specifier. */
  specifier: string;
}

const SOURCE_CANDIDATES = ['', '.ts', '.tsx', '.mts', '/index.ts'];
const BUILT_TO_SOURCE: Record<string, string> = { '.js': '.ts', '.mjs': '.mts', '.jsx': '.tsx' };
/** How many re-export hops a name is followed through before it is given up as a cycle. */
const MAX_HOPS = 32;

/**
 * Lists what each entry point exports, each name with the first sentence of its doc comment.
 *
 * @param root - Package root.
 * @param entries - The entry points, as {@link findEntryPoints} traces them.
 * @returns One index per entry, in the same order.
 * @throws {@link AgentDocsError} If a re-exported module is missing or an `export` statement can't be read.
 *
 * @remarks
 * A re-exported name is followed through `export … from`, `export *` and imports to the declaration that
 * documents it. Where a name is declared twice (a vocabulary's const and its union type), the first doc comment
 * wins.
 */
export function buildExportIndex(root: string, entries: readonly EntryPoint[]): EntryIndex[] {
  const reader = new ModuleReader(root);
  const indexes = entries.map((entry) => {
    const module = reader.read(entry.source);
    const listed = reader.listExports(entry.source, 0);
    return {
      importPath: entry.importPath,
      source: entry.source,
      summary: plainText(module?.moduleDoc[0] ?? ''),
      exports: dedupe(listed.exports),
      foreign: [...listed.foreign].map(([specifier, names]) => ({ specifier, names: [...new Set(names)] })),
    };
  });
  if (reader.problems.length > 0) {
    throw new AgentDocsError([...new Set(reader.problems)]);
  }
  return indexes;
}

/**
 * Keeps the first entry per name, merging what a later one adds.
 *
 * @param listed - Exports in source order, possibly repeating a name.
 * @returns One entry per name; a value wins over a type, and the first summary found is kept.
 */
function dedupe(listed: readonly IndexedExport[]): IndexedExport[] {
  const byName = new Map<string, IndexedExport>();
  for (const entry of listed) {
    const known = byName.get(entry.name);
    if (known === undefined) {
      byName.set(entry.name, { ...entry });
    } else {
      known.isType = known.isType && entry.isType;
      known.summary = known.summary === '' ? entry.summary : known.summary;
    }
  }
  return [...byName.values()];
}

/** Reads and caches the modules an entry reaches, collecting what it can't read. */
class ModuleReader {
  /** One line per module or statement that could not be read. */
  readonly problems: string[] = [];
  readonly #root: string;
  readonly #cache = new Map<string, ModuleSource | undefined>();

  /**
   * Starts a reader for one package.
   *
   * @param root - Package root.
   */
  constructor(root: string) {
    this.#root = root;
  }

  /**
   * Parses a module once.
   *
   * @param file - Path relative to the root.
   * @returns The module, or undefined when the file is missing.
   */
  read(file: string): ModuleSource | undefined {
    if (this.#cache.has(file)) {
      return this.#cache.get(file);
    }
    const full = join(this.#root, file);
    const module = existsSync(full) ? parseModule(file, readFileSync(full, 'utf8')) : undefined;
    this.#cache.set(file, module);
    for (const line of module?.unreadLines ?? []) {
      this.problems.push(
        `${file}:${line} has an export this index can't read: write it as a declaration or an "export { … } from" list.`,
      );
    }
    return module;
  }

  /**
   * Resolves a relative specifier to a source file.
   *
   * @param from - The importing file, relative to the root.
   * @param specifier - The specifier as written.
   * @returns The file relative to the root, or undefined when nothing matches (also reported as a problem).
   */
  resolve(from: string, specifier: string): string | undefined {
    const base = posix.join(posix.dirname(from), specifier);
    const builtExtension = Object.keys(BUILT_TO_SOURCE).find((extension) => base.endsWith(extension));
    const stem = builtExtension ? base.slice(0, -builtExtension.length) : base;
    const mapped = builtExtension ? [`${stem}${BUILT_TO_SOURCE[builtExtension]}`] : [];
    const candidates = [...mapped, ...SOURCE_CANDIDATES.map((suffix) => `${stem}${suffix}`)];
    const found = candidates.find((candidate) => this.#isFile(candidate));
    if (found === undefined) {
      this.problems.push(`${from} imports "${specifier}", which has no source file: fix the path.`);
    }
    return found;
  }

  /**
   * Whether a path is an existing file with a source extension.
   *
   * @param path - Path relative to the root.
   * @returns true for an existing `.ts`, `.tsx` or `.mts` file.
   */
  #isFile(path: string): boolean {
    return /\.(ts|tsx|mts)$/.test(path) && existsSync(join(this.#root, path));
  }

  /**
   * Everything a module exports, in source order.
   *
   * @param file - Path relative to the root.
   * @param hops - Re-export hops taken so far.
   * @returns Its own and re-exported names, and the names it takes from other packages.
   */
  listExports(file: string, hops: number): { exports: IndexedExport[]; foreign: Map<string, string[]> } {
    const exports: IndexedExport[] = [];
    const foreign = new Map<string, string[]>();
    const module = this.read(file);
    if (module === undefined || hops > MAX_HOPS) {
      return { exports, foreign };
    }
    const addForeign = (specifier: string, names: string[]): void => {
      foreign.set(specifier, [...(foreign.get(specifier) ?? []), ...names]);
    };
    const items = [
      ...module.declarations.filter((d) => d.isExported).map((d) => ({ offset: d.offset, declaration: d })),
      ...module.statements.map((s) => ({ offset: s.offset, statement: s })),
    ].sort((a, b) => a.offset - b.offset);
    for (const item of items) {
      if ('declaration' in item) {
        const { name, isType, summary } = item.declaration;
        exports.push({ name, isType, summary, source: file });
        continue;
      }
      const { form, names, specifier } = item.statement;
      const isForeign = specifier !== null && specifier.startsWith('.') === false;
      if (isForeign) {
        addForeign(specifier, form === ExportForm.All ? ['*'] : names.map((n) => n.exported));
        continue;
      }
      const target = specifier === null ? file : this.resolve(file, specifier);
      if (target === undefined) {
        continue;
      }
      if (form === ExportForm.All) {
        const inner = this.listExports(target, hops + 1);
        exports.push(...inner.exports);
        for (const [innerSpecifier, innerNames] of inner.foreign) {
          addForeign(innerSpecifier, innerNames);
        }
        continue;
      }
      if (form === ExportForm.Namespace) {
        const summary = plainText(this.read(target)?.moduleDoc[0] ?? '');
        exports.push(...names.map((n) => ({ name: n.exported, isType: n.isType, summary, source: target })));
        continue;
      }
      for (const name of names) {
        const described = this.describe(target, name.local, hops + 1);
        if (described !== undefined && 'specifier' in described) {
          addForeign(described.specifier, [name.exported]);
          continue;
        }
        const isType = name.isType || (described?.isType ?? false);
        exports.push({
          name: name.exported,
          isType,
          summary: described?.summary ?? '',
          source: described?.source ?? target,
        });
      }
    }
    return { exports, foreign };
  }

  /**
   * Follows a name to the declaration that documents it.
   *
   * @param file - The module the name is looked up in.
   * @param name - The name inside that module.
   * @param hops - Re-export hops taken so far.
   * @returns Whether it is a type and its summary, the package it comes from instead, or undefined when it can't be found.
   */
  describe(file: string, name: string, hops: number): Described | Foreign | undefined {
    const module = this.read(file);
    if (module === undefined || hops > MAX_HOPS) {
      return undefined;
    }
    const declared = module.declarations.filter((d) => d.name === name);
    if (declared.length > 0) {
      const summary = declared.find((d) => d.summary !== '')?.summary ?? '';
      return { isType: declared.every((d) => d.isType), summary, source: file };
    }
    const imported = module.imports.get(name);
    if (imported !== undefined) {
      return this.#follow(file, imported.specifier, imported.imported, hops);
    }
    for (const statement of module.statements) {
      const listed = statement.names.find((n) => n.exported === name);
      const isListed = listed !== undefined && statement.form === ExportForm.List && statement.specifier !== null;
      if (isListed) {
        return this.#follow(file, statement.specifier ?? '', listed.local, hops);
      }
      if (statement.form === ExportForm.All && statement.specifier?.startsWith('.')) {
        const target = this.resolve(file, statement.specifier);
        const found = target === undefined ? undefined : this.describe(target, name, hops + 1);
        if (found !== undefined) {
          return found;
        }
      }
    }
    return undefined;
  }

  /**
   * Describes a name in the module a specifier names.
   *
   * @param from - The file the specifier is written in.
   * @param specifier - The specifier.
   * @param name - The name inside the target module.
   * @param hops - Re-export hops taken so far.
   * @returns What {@link ModuleReader.describe} finds there, or the package when it is another one.
   */
  #follow(from: string, specifier: string, name: string, hops: number): Described | Foreign | undefined {
    if (specifier.startsWith('.') === false) {
      return { specifier };
    }
    const target = this.resolve(from, specifier);
    return target === undefined ? undefined : this.describe(target, name, hops + 1);
  }
}
