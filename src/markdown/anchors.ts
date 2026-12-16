import { frontmatterEnd } from './frontmatter.ts';

/** A heading as a link can target it. */
export interface Heading {
  /** Number of `#` marks, 1 to 6; a `===` underline is 1 and a `---` underline 2. */
  level: number;
  /** GitHub's anchor for it, with the `-1` suffix a repeat gets. */
  anchor: string;
  /** The 0-based index of the line the heading starts on. */
  line: number;
}

/** A line of markdown outside code fences. */
export interface ProseLine {
  /** The line's text. */
  text: string;
  /** Its 0-based index in the file. */
  index: number;
}

/** An opening code fence: three or more backticks or tildes, indented at most three spaces. */
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const ATX_HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
/** A line that can't be part of a paragraph a setext underline turns into a heading. */
const NOT_PARAGRAPH = /^(?: {4}|\t| {0,3}(?:[#>|<]|[-*+][ \t]|\d+[.)][ \t]|$))/;
const SETEXT_LEVEL_ONE = '=';
/** `[text](target)` or `![alt](target)`, with an optional title; the target may be in `<…>`. */
const INLINE_LINK = /\]\(\s*(<[^>\n]*>|[^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
/** `[label]: target`, a reference definition. */
const REFERENCE_DEFINITION = /^ {0,3}\[[^\]]+\]:\s*(<[^>\n]*>|\S+)/;
const CODE_SPAN = /(`+)(?:(?!\1)[\s\S])*?\1/g;
const IMAGE_OR_LINK = /!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])?/g;
const AUTOLINK = /<((?:[a-z][a-z0-9+.-]*:|mailto:)[^>\s]*)>/gi;
const HTML_TAG = /<\/?[a-z][^>]*>/gi;
const EMPHASIS = /(^|[^\p{L}\p{N}])(\*{1,3}|_{1,3})(?=\S)(.*?\S)\2(?=[^\p{L}\p{N}]|$)/gu;
const ESCAPE = /\\([!-/:-@[-`{-~])/g;
/** Marks where a code span was lifted out, so the markup rules leave its content alone; a private-use character. */
const PLACEHOLDER = '\uE000';
const PLACEHOLDER_INDEX = /\uE000(\d+)\uE000/g;
/** What GitHub drops from a heading's text to make its anchor: all but letters, marks, digits, `_`, `-` and spaces. */
const NOT_ANCHOR = /[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Join_Control} -]/gu;

/**
 * GitHub's heading anchor: lower case, all but letters, digits, `_` and `-` dropped, each space a hyphen.
 *
 * @param heading - Heading text without its `#` marks, as markdown.
 * @returns The anchor without `#`.
 *
 * @remarks
 * Links, images, emphasis, code spans and inline HTML are reduced to the text GitHub shows before it makes the
 * anchor, so `## [Install](x.md)` anchors as `install`.
 */
export function slug(heading: string): string {
  return headingText(heading).trim().toLowerCase().replace(NOT_ANCHOR, '').replace(/ /g, '-');
}

/**
 * The text a heading shows: what its markdown renders to, without the markup.
 *
 * @param heading - Heading text as markdown.
 * @returns The text, with code spans kept as their content.
 */
function headingText(heading: string): string {
  const spans: string[] = [];
  const withoutCode = heading.replace(CODE_SPAN, (span: string, ticks: string) => {
    spans.push(span.slice(ticks.length, -ticks.length).trim());
    return `${PLACEHOLDER}${spans.length - 1}${PLACEHOLDER}`;
  });
  return withoutCode
    .replace(IMAGE_OR_LINK, '$1')
    .replace(AUTOLINK, '$1')
    .replace(HTML_TAG, '')
    .replace(EMPHASIS, '$1$3')
    .replace(ESCAPE, '$1')
    .replace(PLACEHOLDER_INDEX, (_whole, index: string) => spans[Number(index)]);
}

/**
 * The lines of a markdown text that sit outside code fences and frontmatter.
 *
 * @param text - Markdown source.
 * @returns The lines in order, with their indexes; fence lines themselves left out.
 *
 * @remarks
 * A fence opens with three or more backticks or tildes and closes on a line of the same character at least as
 * long, as CommonMark has it. A fence never closed runs to the end of the file. A `---` block opening the file is
 * frontmatter, as GitHub and skill clients read it, so its closing line is no heading underline.
 */
export function proseLines(text: string): ProseLine[] {
  const out: ProseLine[] = [];
  let fence: string | undefined;
  const lines = text.split('\n');
  const bodyStart = frontmatterEnd(lines) + 1;
  for (const [index, line] of lines.entries()) {
    if (index < bodyStart) {
      continue;
    }
    if (fence !== undefined) {
      const isClosing = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*$`).test(line);
      fence = isClosing ? undefined : fence;
      continue;
    }
    const opening = line.match(FENCE_OPEN)?.[1];
    const isBacktickInInfo =
      opening?.startsWith('`') && line.slice(line.indexOf(opening) + opening.length).includes('`');
    if (opening !== undefined && isBacktickInInfo === false) {
      fence = opening;
      continue;
    }
    out.push({ text: line, index });
  }
  return out;
}

/**
 * Every heading outside code fences, `#` and underlined alike, anchored the way GitHub anchors them.
 *
 * @param text - Markdown source.
 * @returns The headings in order.
 */
export function headings(text: string): Heading[] {
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  const unique = (base: string): string => {
    let anchor = base;
    while (seen.has(anchor)) {
      const count = (counts.get(base) ?? 0) + 1;
      counts.set(base, count);
      anchor = `${base}-${count}`;
    }
    seen.add(anchor);
    return anchor;
  };
  const found: Heading[] = [];
  let paragraph: ProseLine[] = [];
  let previousIndex = -1;
  for (const line of proseLines(text)) {
    const isAfterFence = line.index !== previousIndex + 1;
    previousIndex = line.index;
    paragraph = isAfterFence ? [] : paragraph;
    const atx = line.text.match(ATX_HEADING);
    if (atx !== null) {
      found.push({ level: atx[1].length, anchor: unique(slug(atx[2] ?? '')), line: line.index });
      paragraph = [];
      continue;
    }
    const underline = line.text.match(SETEXT_UNDERLINE)?.[1];
    if (underline !== undefined && paragraph.length > 0) {
      const level = underline.startsWith(SETEXT_LEVEL_ONE) ? 1 : 2;
      const content = paragraph.map((entry) => entry.text.trim()).join(' ');
      found.push({ level, anchor: unique(slug(content)), line: paragraph[0].index });
      paragraph = [];
      continue;
    }
    const isParagraph = NOT_PARAGRAPH.test(line.text) === false;
    paragraph = isParagraph ? [...paragraph, line] : [];
  }
  return found;
}

/**
 * Link targets outside code fences and code spans: inline links and images, and reference definitions.
 *
 * @param text - Markdown source.
 * @returns Each target, `<…>` brackets removed, in order.
 */
export function links(text: string): string[] {
  return proseLines(text).flatMap(({ text: line }) => {
    const code = line.replace(CODE_SPAN, '``');
    const inline = [...code.matchAll(INLINE_LINK)].map((match) => match[1]);
    const definition = code.match(REFERENCE_DEFINITION)?.[1];
    const targets = definition === undefined ? inline : [...inline, definition];
    return targets.map((target) => target.replace(/^<(.*)>$/, '$1'));
  });
}
