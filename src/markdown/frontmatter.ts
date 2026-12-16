/** The `---` line that opens and closes a frontmatter block. */
const DELIMITER = /^---[ \t]*$/;
/** A top-level `key: value` line; the value may be empty, or a `>` or `|` block marker. */
const FIELD = /^([A-Za-z_][\w-]*):(?:[ \t]+(.*?))?[ \t]*$/;
/** A block scalar's marker, with its optional chomping indicator. */
const BLOCK_MARKER = /^[>|][+-]?$/;
const INDENTED = /^[ \t]+\S/;

/**
 * The top-level scalar fields of a markdown file's YAML frontmatter.
 *
 * @param text - Markdown source.
 * @returns Each field's value as text, or undefined when the file doesn't open with a `---` block that closes.
 *
 * @remarks
 * Reads the subset skill frontmatter uses: `key: value`, a quoted value, and a value continued on indented lines,
 * folded (`>`) or plain, which are joined with spaces. Literal (`|`) blocks keep their line breaks. A list or nested
 * map is read as its indented lines joined the same way; no rule reads one.
 */
export function frontmatter(text: string): Record<string, string> | undefined {
  const lines = text.split('\n');
  const end = frontmatterEnd(lines);
  if (end === -1) {
    return undefined;
  }
  const fields: Record<string, string> = {};
  let key: string | undefined;
  let parts: string[] = [];
  let separator = ' ';
  const flush = (): void => {
    if (key !== undefined) {
      fields[key] = unquote(parts.join(separator).trim());
    }
  };
  for (const line of lines.slice(1, end)) {
    const field = line.match(FIELD);
    if (field !== null) {
      flush();
      key = field[1];
      const value = field[2] ?? '';
      const isBlock = BLOCK_MARKER.test(value);
      separator = isBlock && value.startsWith('|') ? '\n' : ' ';
      parts = isBlock || value === '' ? [] : [value];
      continue;
    }
    const isContinuation = key !== undefined && INDENTED.test(line);
    parts = isContinuation ? [...parts, line.trim()] : parts;
  }
  flush();
  return fields;
}

/**
 * Where a file's frontmatter block ends.
 *
 * @param lines - The file's lines.
 * @returns The index of the closing `---` line, or -1 when the file doesn't open with a block that closes.
 */
export function frontmatterEnd(lines: readonly string[]): number {
  if (DELIMITER.test(lines[0] ?? '') === false) {
    return -1;
  }
  return lines.findIndex((line, index) => index > 0 && DELIMITER.test(line));
}

/**
 * A YAML scalar without its surrounding quotes.
 *
 * @param value - The scalar as written.
 * @returns Its text; a doubled `''` inside single quotes becomes one.
 */
function unquote(value: string): string {
  const quote = value[0];
  const isQuoted = value.length >= 2 && (quote === '"' || quote === "'") && value.endsWith(quote);
  if (isQuoted === false) {
    return value;
  }
  const inner = value.slice(1, -1);
  return quote === "'" ? inner.replace(/''/g, "'") : inner.replace(/\\"/g, '"');
}
