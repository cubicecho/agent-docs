import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentDocsError } from './errors.ts';

/** A parsed JSON object whose fields are not yet narrowed. */
export type JsonObject = Record<string, unknown>;

/**
 * Tells a JSON object from an array, null or a scalar.
 *
 * @param value - Any parsed JSON value.
 * @returns true when `value` is a plain object.
 */
export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && Array.isArray(value) === false;
}

/**
 * Reads and parses a JSON file under the package root.
 *
 * @param root - Package root.
 * @param path - File path relative to the root, with `/` separators.
 * @returns The parsed value, or undefined when the file is absent.
 * @throws {@link AgentDocsError} If the file is not valid JSON.
 */
export function readJsonFile(root: string, path: string): unknown {
  const full = join(root, path);
  if (existsSync(full) === false) {
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(full, 'utf8'));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new AgentDocsError([`${path} is not valid JSON: ${reason}. Fix the syntax.`]);
  }
}

/**
 * A string field of an object, if it holds one.
 *
 * @param object - Parsed JSON object.
 * @param key - Field name.
 * @returns The value, or undefined when the field is missing or not a string.
 */
export function stringField(object: JsonObject, key: string): string | undefined {
  const value = object[key];
  return typeof value === 'string' ? value : undefined;
}
