import { AgentDocsError } from '../core/errors.ts';

/** One `/** … *\/` comment. */
export interface DocBlock {
  /** Offset of the opening `/**`. */
  start: number;
  /** Offset just past the closing delimiter. */
  end: number;
  /** The comment's lines, `*` margin stripped. */
  body: string[];
}

/** A source file with its comments found. */
export interface ScannedSource {
  /** The source with every comment replaced by spaces, newlines and offsets kept, so patterns never match inside one. */
  code: string;
  /** Every doc comment, in order. */
  docBlocks: DocBlock[];
}

const DOC_OPEN = '/**';
const COMMENT_CLOSE = '*/';
const QUOTES = new Set(['"', "'", '`']);
/** A `/` after one of these (or at the start) opens a regex literal rather than dividing. */
const BEFORE_REGEX = /[(,=:[!&|?{};+\-*%<>~^]$|(?:^|[^\w$])(?:return|typeof|case|of|in)$/;
const MARGIN = /^\s*\* ?/;
/** How many characters before a `/` are enough to see the keyword or operator in front of it. */
const REGEX_LOOKBEHIND = 8;

/**
 * Finds the comments in a TypeScript file.
 *
 * @param file - The file's path, for messages.
 * @param source - The file's text.
 * @returns The source with comments blanked, and its doc comments.
 * @throws {@link AgentDocsError} If a block comment is never closed.
 *
 * @remarks
 * Strings, template literals and regex literals are stepped over, so a `//` in a URL or a `/*` in a pattern is
 * not taken for a comment.
 */
export function scanSource(file: string, source: string): ScannedSource {
  const parts: string[] = [];
  const docBlocks: DocBlock[] = [];
  let copiedTo = 0;
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (QUOTES.has(char)) {
      i = skipQuoted(source, i);
      continue;
    }
    const isLineComment = char === '/' && next === '/';
    const isBlockComment = char === '/' && next === '*';
    if (isLineComment || isBlockComment) {
      const end = isLineComment ? lineEnd(source, i) : blockEnd(file, source, i);
      const isDoc = isBlockComment && source.startsWith(DOC_OPEN, i) && end - i > DOC_OPEN.length + 1;
      if (isDoc) {
        docBlocks.push({ start: i, end, body: docBody(source.slice(i + DOC_OPEN.length, end - COMMENT_CLOSE.length)) });
      }
      parts.push(source.slice(copiedTo, i), source.slice(i, end).replace(/[^\n]/g, ' '));
      copiedTo = end;
      i = end;
      continue;
    }
    const opensRegex = char === '/' && BEFORE_REGEX.test(source.slice(Math.max(0, i - REGEX_LOOKBEHIND), i).trimEnd());
    if (opensRegex) {
      i = skipRegex(source, i);
      continue;
    }
    i += 1;
  }
  parts.push(source.slice(copiedTo));
  return { code: parts.join(''), docBlocks };
}

/**
 * Offset of the end of the line a position is on.
 *
 * @param source - The text.
 * @param from - A position on the line.
 * @returns The offset of its newline, or the text's length on the last line.
 */
function lineEnd(source: string, from: number): number {
  const newline = source.indexOf('\n', from);
  return newline === -1 ? source.length : newline;
}

/**
 * Offset just past the block comment that opens at a position.
 *
 * @param file - The file's path, for messages.
 * @param source - The text.
 * @param from - Offset of the opening `/*`.
 * @returns Offset just past its `*\/`.
 * @throws {@link AgentDocsError} If the comment is never closed.
 */
function blockEnd(file: string, source: string, from: number): number {
  const close = source.indexOf(COMMENT_CLOSE, from + 2);
  if (close === -1) {
    const line = source.slice(0, from).split('\n').length;
    throw new AgentDocsError([`${file}:${line} opens a comment that never closes: add the closing "*/".`]);
  }
  return close + COMMENT_CLOSE.length;
}

/**
 * Offset just past the string or template literal that opens at a position.
 *
 * @param source - The text.
 * @param from - Offset of the opening quote.
 * @returns Offset just past the closing quote; a plain string also ends at its line's end.
 */
function skipQuoted(source: string, from: number): number {
  const quote = source[from];
  let i = from + 1;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === quote) {
      return i + 1;
    }
    const isUnterminatedLine = char === '\n' && quote !== '`';
    if (isUnterminatedLine) {
      return i;
    }
    i += 1;
  }
  return i;
}

/**
 * Offset just past the regex literal that opens at a position.
 *
 * @param source - The text.
 * @param from - Offset of the opening `/`.
 * @returns Offset just past the closing `/`, or the line's end when there is none.
 */
function skipRegex(source: string, from: number): number {
  let inClass = false;
  for (let i = from + 1; i < source.length; i++) {
    const char = source[i];
    if (char === '\\') {
      i += 1;
    } else if (char === '\n') {
      return i;
    } else if (char === '[') {
      inClass = true;
    } else if (char === ']') {
      inClass = false;
    } else if (char === '/' && inClass === false) {
      return i + 1;
    }
  }
  return source.length;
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
