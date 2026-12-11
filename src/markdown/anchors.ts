/** A heading as a link can target it. */
export interface Heading {
  /** Number of `#` marks, 1 to 6. */
  level: number;
  /** GitHub's anchor for it, with the `-1` suffix a repeat gets. */
  anchor: string;
}

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6}) (.*)$/;
const LINK_TARGET = /\]\(([^)\s]+)\)/g;
const CODE_SPAN = /`[^`]*`/g;

/**
 * GitHub's heading anchor: lower case, punctuation dropped, spaces to hyphens.
 *
 * @param heading - Heading text without its `#` marks.
 * @returns The anchor without `#`; underscores and hyphens are kept.
 */
export function slug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** A line of markdown outside code fences, and where it sits. */
export interface ProseLine {
  /** Its line number in the file, counted from 1. */
  number: number;
  /** The line itself. */
  text: string;
}

/**
 * The lines of a markdown text that sit outside code fences, with their line numbers.
 *
 * @param text - Markdown source.
 * @returns The lines in order, fence lines themselves left out.
 */
export function numberedProseLines(text: string): ProseLine[] {
  const out: ProseLine[] = [];
  let isFenced = false;
  for (const [index, line] of text.split('\n').entries()) {
    if (FENCE.test(line)) {
      isFenced = isFenced === false;
      continue;
    }
    if (isFenced === false) {
      out.push({ number: index + 1, text: line });
    }
  }
  return out;
}

/**
 * The lines of a markdown text that sit outside code fences.
 *
 * @param text - Markdown source.
 * @returns The lines in order, fence lines themselves left out.
 */
export function proseLines(text: string): string[] {
  return numberedProseLines(text).map((line) => line.text);
}

/**
 * Every heading outside code fences, anchored the way GitHub anchors them.
 *
 * @param text - Markdown source.
 * @returns The headings in order.
 */
export function headings(text: string): Heading[] {
  const seen = new Map<string, number>();
  return proseLines(text).flatMap((line) => {
    const match = line.match(HEADING);
    if (match === null) {
      return [];
    }
    const base = slug(match[2]);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return [{ level: match[1].length, anchor: count === 0 ? base : `${base}-${count}` }];
  });
}

/**
 * Link targets outside code fences and code spans.
 *
 * @param text - Markdown source.
 * @returns Each `](target)` target, in order.
 */
export function links(text: string): string[] {
  return proseLines(text).flatMap((line) =>
    [...line.replace(CODE_SPAN, '``').matchAll(LINK_TARGET)].map((match) => match[1]),
  );
}
