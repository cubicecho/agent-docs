/** A period, `!` or `?` (and any closing quote or bracket) followed by whitespace or the end: a sentence end. */
const SENTENCE_END = /[.!?]['")\]]*(?=\s|$)/g;
/** Text ending in one of these abbreviations has not ended a sentence, whatever comes before it: `(e.g.`. */
const ABBREVIATION = /(?:^|[^\p{L}])(?:e\.g|i\.e|cf|vs|viz|approx|incl|resp)\.$/iu;
/** `etc.` ends a sentence only when a capital letter opens the next. */
const ETC = /(?:^|[^\p{L}])etc\.$/iu;
const CAPITAL_NEXT = /^\s+\p{Lu}/u;
const BACKTICK = /`/g;
const TSDOC_LINK = /\{@link(?:code|plain)?\s+([^}|]+?)(?:\s*\|\s*([^}]+?))?\s*\}/g;
const MARKDOWN_LINK = /\[([^\]]+)\]\([^)]*\)/g;

/**
 * The paragraphs of a doc comment ahead of its first tag, each on one line.
 *
 * @param body - The comment's lines, `*` margin stripped.
 * @returns The paragraphs, blank-line separated in the comment.
 *
 * @remarks
 * Tags, and the `@remarks` prose under them, are not the summary's; a block written without the blank line above
 * its tags would otherwise run its summary on into them.
 */
export function paragraphs(body: readonly string[]): string[] {
  const out: string[] = [];
  let current: string[] = [];
  for (const line of body) {
    const trimmed = line.trim();
    if (trimmed.startsWith('@')) {
      break;
    }
    if (trimmed === '') {
      out.push(current.join(' '));
      current = [];
    } else {
      current.push(trimmed);
    }
  }
  out.push(current.join(' '));
  return out.filter((entry) => entry !== '');
}

/**
 * Reduces TSDoc and markdown links to their text.
 *
 * @param text - One paragraph of a doc comment.
 * @returns `{@link X | label}` as `label`, `{@link X}` as `X`, and `[text](url)` as `text`.
 */
export function plainText(text: string): string {
  return text
    .replace(TSDOC_LINK, (_whole, target: string, label: string | undefined) => label ?? target)
    .replace(MARKDOWN_LINK, '$1');
}

/**
 * The first sentence of a paragraph.
 *
 * @param text - One paragraph, on one line.
 * @returns Its text up to the first sentence end, or all of it when it has none.
 *
 * @remarks
 * A period inside a code span, or after an abbreviation such as `e.g.` or `i.e.` (also after a bracket, as in
 * `(e.g. a host)`), does not end the sentence.
 */
export function firstSentence(text: string): string {
  for (const match of text.matchAll(SENTENCE_END)) {
    const head = text.slice(0, match.index + match[0].length);
    const tail = text.slice(head.length);
    const backticks = head.match(BACKTICK)?.length ?? 0;
    const isInCode = backticks % 2 === 1;
    const isAbbreviation = ABBREVIATION.test(head) || (ETC.test(head) && CAPITAL_NEXT.test(tail) === false);
    if (isInCode || isAbbreviation) {
      continue;
    }
    return head;
  }
  return text;
}

/**
 * The one-line summary a doc comment gives the index.
 *
 * @param body - The comment's lines, `*` margin stripped.
 * @returns The first sentence of its first paragraph, links reduced to text; empty when it has no prose.
 */
export function summarize(body: readonly string[]): string {
  const [first = ''] = paragraphs(body);
  return firstSentence(plainText(first));
}
