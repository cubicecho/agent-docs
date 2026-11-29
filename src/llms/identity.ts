import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LlmsConfig } from '../core/config.ts';
import { AgentDocsError } from '../core/errors.ts';
import { isJsonObject, readJsonFile, stringField } from '../core/json.ts';

/** The llms.txt title and summary. */
export interface PackageIdentity {
  /** The `# H1`. */
  title: string;
  /** The `>` line, on one line. */
  summary: string;
}

/** A manifest's name and description, whichever it has. */
interface ManifestFields {
  name?: string;
  description?: string;
}

/**
 * The package's title and one-line summary, from the first manifest that has them.
 *
 * @param root - Package root.
 * @param config - `_agents/llms.json`, whose `title` and `summary` win.
 * @returns The title and summary.
 * @throws {@link AgentDocsError} If no manifest or config gives one of them.
 *
 * @remarks
 * Manifests are read in this order: package.json, haxelib.json, pyproject.toml (`[project]`), and Home
 * Assistant's manifest.json.
 */
export function packageIdentity(root: string, config: LlmsConfig): PackageIdentity {
  const manifests = [
    jsonManifest(root, 'package.json'),
    jsonManifest(root, 'haxelib.json'),
    pyprojectManifest(root),
    jsonManifest(root, 'manifest.json'),
  ].filter((manifest) => manifest !== undefined);
  const title = config.title ?? manifests.find((m) => m.name)?.name;
  const summary = config.summary ?? manifests.find((m) => m.description)?.description;
  const problems: string[] = [];
  if (!title) {
    problems.push('no title: add "name" to a manifest, or "title" to _agents/llms.json.');
  }
  if (!summary) {
    problems.push('no summary: add "description" to a manifest, or "summary" to _agents/llms.json.');
  }
  if (!title || !summary) {
    throw new AgentDocsError(problems);
  }
  return { title, summary: summary.replace(/\s+/g, ' ').trim() };
}

/**
 * The name and description of a JSON manifest.
 *
 * @param root - Package root.
 * @param path - Manifest file name.
 * @returns Its fields, or undefined when the file is absent or not an object.
 */
function jsonManifest(root: string, path: string): ManifestFields | undefined {
  const parsed = readJsonFile(root, path);
  if (isJsonObject(parsed) === false) {
    return undefined;
  }
  return { name: stringField(parsed, 'name'), description: stringField(parsed, 'description') };
}

/**
 * The `name` and `description` of pyproject.toml's `[project]` table.
 *
 * @param root - Package root.
 * @returns Its fields, or undefined when there is no pyproject.toml.
 */
function pyprojectManifest(root: string): ManifestFields | undefined {
  const full = join(root, 'pyproject.toml');
  if (existsSync(full) === false) {
    return undefined;
  }
  const text = readFileSync(full, 'utf8');
  const table = text.split(/^\[project\]\s*$/m)[1]?.split(/^\[/m)[0] ?? '';
  const field = (key: string): string | undefined => table.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm'))?.[1];
  return { name: field('name'), description: field('description') };
}
