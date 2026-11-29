import { isJsonObject, type JsonObject, readJsonFile, stringField } from './json.ts';

/** A peer dependency as llms.txt states it. */
export interface PeerDependency {
  /** Package name. */
  name: string;
  /** Version range. */
  range: string;
  /** Whether `peerDependenciesMeta` marks it optional. */
  isOptional: boolean;
}

/** The parts of package.json both commands read. */
export interface PackageManifest {
  /** `name`, when it is a string. */
  name?: string;
  /** `description`, when it is a string. */
  description?: string;
  /** `private: true`: the package is never published. */
  isPrivate: boolean;
  /** A private package with `workspaces`: a monorepo root that publishes nothing itself. */
  isWorkspaceRoot: boolean;
  /** `files`, when it is a list; undefined means npm's default of everything. */
  files?: string[];
  /** `exports` as written; undefined when absent. */
  exports: unknown;
  /** `engines.node`. */
  nodeRange?: string;
  /** `peerDependencies`, in the order written. */
  peers: PeerDependency[];
  /** `scripts`, keeping only string-valued entries. */
  scripts: Record<string, string>;
}

/**
 * Reads package.json at the package root.
 *
 * @param root - Package root.
 * @returns The manifest, or undefined when there is no package.json.
 * @throws {@link AgentDocsError} If package.json is not valid JSON.
 */
export function readPackageManifest(root: string): PackageManifest | undefined {
  const parsed = readJsonFile(root, 'package.json');
  if (isJsonObject(parsed) === false) {
    return undefined;
  }
  const isPrivate = parsed.private === true;
  const files = Array.isArray(parsed.files) ? parsed.files.filter((entry) => typeof entry === 'string') : undefined;
  const engines = isJsonObject(parsed.engines) ? parsed.engines : {};
  return {
    name: stringField(parsed, 'name'),
    description: stringField(parsed, 'description'),
    isPrivate,
    isWorkspaceRoot: isPrivate && Boolean(parsed.workspaces),
    files,
    exports: parsed.exports,
    nodeRange: stringField(engines, 'node'),
    peers: peerDependencies(parsed),
    scripts: stringEntries(parsed.scripts),
  };
}

/**
 * The peer dependencies a manifest declares.
 *
 * @param manifest - Parsed package.json.
 * @returns One entry per string-valued `peerDependencies` field.
 */
function peerDependencies(manifest: JsonObject): PeerDependency[] {
  const peers = isJsonObject(manifest.peerDependencies) ? manifest.peerDependencies : {};
  const meta = isJsonObject(manifest.peerDependenciesMeta) ? manifest.peerDependenciesMeta : {};
  return Object.entries(peers).flatMap(([name, range]) => {
    if (typeof range !== 'string') {
      return [];
    }
    const entryMeta = meta[name];
    const isOptional = isJsonObject(entryMeta) && entryMeta.optional === true;
    return [{ name, range, isOptional }];
  });
}

/**
 * The string-valued fields of a JSON object, such as `scripts`.
 *
 * @param value - The parsed field.
 * @returns Its string entries; empty when it is not an object.
 */
function stringEntries(value: unknown): Record<string, string> {
  if (isJsonObject(value) === false) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}
