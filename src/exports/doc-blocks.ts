/** One `/** … *\/` comment. */
export interface DocBlock {
  /** Offset of the opening `/**`. */
  start: number;
  /** Offset just past the closing delimiter. */
  end: number;
  /** The comment's lines, `*` margin stripped. */
  body: string[];
}

/** A comment as the parser reports it: `value` is the text between the delimiters. */
export interface ParsedComment {
  /** `Block` for `/* … *\/`, `Line` for `// …`. */
  type: string;
  /** The text between the delimiters. */
  value: string;
  /** Offset of the comment's first character. */
  start: number;
  /** Offset just past its last character. */
  end: number;
}

const BLOCK_COMMENT = 'Block';
const DOC_MARK = '*';
const MARGIN = /^\s*\* ?/;

/**
 * The doc comments among a file's comments.
 *
 * @param comments - Every comment the parser found, in order.
 * @returns The `/** … *\/` ones, in order; an empty `/**\/` is not one.
 */
export function docBlocks(comments: readonly ParsedComment[]): DocBlock[] {
  return comments
    .filter((comment) => comment.type === BLOCK_COMMENT && comment.value.startsWith(DOC_MARK))
    .filter((comment) => comment.value !== DOC_MARK)
    .map((comment) => ({
      start: comment.start,
      end: comment.end,
      body: docBody(comment.value.slice(DOC_MARK.length)),
    }));
}

/**
 * The doc comment directly above a position, with no blank line between.
 *
 * @param source - The file's text.
 * @param blocks - The file's doc comments.
 * @param offset - Where the declaration starts.
 * @returns The comment, or undefined when the nearest one is separated by a blank line or by code.
 *
 * @remarks
 * `//` lines and decorator lines between the comment and the declaration still leave it attached.
 */
export function attachedBlock(source: string, blocks: readonly DocBlock[], offset: number): DocBlock | undefined {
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
export function isFollowedByBlankLine(source: string, block: DocBlock): boolean {
  const [rest = '', next] = source.slice(block.end).split('\n', 2);
  return rest.trim() === '' && (next === undefined || next.trim() === '');
}

/**
 * The lines of a doc comment's inside, `*` margin stripped.
 *
 * @param inner - The text between `/**` and `*\/`.
 * @returns The lines, with the empty first and last lines of the block form dropped.
 */
function docBody(inner: string): string[] {
  const lines = inner.split('\n').map((line, index) => (index === 0 ? line : line.replace(MARGIN, '')).trimEnd());
  while (lines.length > 0 && lines[0].trim() === '') {
    lines.shift();
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }
  return lines;
}
