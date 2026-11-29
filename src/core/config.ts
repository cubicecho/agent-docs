import { CONFIG_FILE } from '../consts.ts';
import { LAYOUT_DEFAULTS } from '../defaults.ts';
import { AgentDocsError } from './errors.ts';
import { isJsonObject, type JsonObject, readJsonFile } from './json.ts';

/** `_agents/llms.json`, the overrides both commands share, with its defaults filled in. */
export interface LlmsConfig {
  /** Replaces the manifest's name as the llms.txt title. */
  title?: string;
  /** Replaces the manifest's description as the llms.txt summary. */
  summary?: string;
  /** Heading text per docs subfolder name, replacing the one made from the folder name. */
  sections: Record<string, string>;
  /** Markdown appended after the generated sections. */
  extra?: string;
  /**
   * The pages' folder, relative to the package root, with `/` separators.
   *
   * @defaultValue `LAYOUT_DEFAULTS.docsDir`
   */
  docsDir: string;
  /**
   * Whether llms.txt indexes the package's exports.
   *
   * @defaultValue `true`
   */
  exports: boolean;
}

/**
 * Reads `_agents/llms.json`, or the defaults when it is absent.
 *
 * @param root - Package root.
 * @returns The config, every field checked.
 * @throws {@link AgentDocsError} If the file is not JSON or a field has the wrong type.
 */
export function loadLlmsConfig(root: string): LlmsConfig {
  const parsed = readJsonFile(root, CONFIG_FILE) ?? {};
  if (isJsonObject(parsed) === false) {
    throw new AgentDocsError([`${CONFIG_FILE} must hold a JSON object.`]);
  }
  const problems: string[] = [];
  const text = (key: string): string | undefined => {
    const value = parsed[key];
    if (value === undefined || typeof value === 'string') {
      return value;
    }
    problems.push(`${CONFIG_FILE} "${key}" must be a string.`);
    return undefined;
  };
  const config: LlmsConfig = {
    title: text('title'),
    summary: text('summary'),
    extra: text('extra'),
    docsDir: (text('docsDir') ?? LAYOUT_DEFAULTS.docsDir).replace(/^\.\//, '').replace(/\/$/, ''),
    sections: sectionNames(parsed, problems),
    exports: parsed.exports !== false,
  };
  const hasBadExports = parsed.exports !== undefined && typeof parsed.exports !== 'boolean';
  if (hasBadExports) {
    problems.push(`${CONFIG_FILE} "exports" must be true or false.`);
  }
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  return config;
}

/**
 * The `sections` map of the config, keeping only string headings.
 *
 * @param parsed - Parsed llms.json.
 * @param problems - Receives a line for each entry that is not a string; appended to in place.
 * @returns Heading text per folder name.
 */
function sectionNames(parsed: JsonObject, problems: string[]): Record<string, string> {
  const { sections } = parsed;
  if (sections === undefined) {
    return {};
  }
  if (isJsonObject(sections) === false) {
    problems.push(`${CONFIG_FILE} "sections" must map folder names to heading text.`);
    return {};
  }
  const named: Record<string, string> = {};
  for (const [folder, heading] of Object.entries(sections)) {
    if (typeof heading === 'string') {
      named[folder] = heading;
    } else {
      problems.push(`${CONFIG_FILE} "sections.${folder}" must be a string.`);
    }
  }
  return named;
}
