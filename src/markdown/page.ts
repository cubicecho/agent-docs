import { AgentDocsError } from '../core/errors.ts';

/** What llms.txt says about one page. */
export interface PageSummary {
  /** The page's `# H1`, the link text. */
  title: string;
  /** The first plain paragraph under it, on one line with its links reduced to their text. */
  note: string;
}

const H1 = /^# \S/;
const NOT_PROSE = /^(#|>|[-*|]|\d+\.|<|```)/;
const MARKDOWN_LINK = /\[([^\]]+)\]\([^)]*\)/g;

/**
 * Reads a page's title and its one-paragraph summary.
 *
 * @param path - The page's path, for messages.
 * @param text - The page's markdown.
 * @returns The title and the note.
 * @throws {@link AgentDocsError} If the page has no `# Title` line or no paragraph under it.
 *
 * @remarks
 * HTML comments, code fences, lists, quotes, tables and headings are skipped on the way to the paragraph.
 * Links become their text, because a relative link from a page breaks once copied into llms.txt.
 */
export function describePage(path: string, text: string): PageSummary {
  const lines = text.split('\n');
  const h1Index = lines.findIndex((line) => H1.test(line));
  if (h1Index === -1) {
    throw new AgentDocsError([`${path} has no "# Title" line: start the page with one.`]);
  }
  const title = lines[h1Index].slice(2).trim();
  const paragraph: string[] = [];
  let inFence = false;
  let inComment = false;
  for (const line of lines.slice(h1Index + 1)) {
    if (line.startsWith('```')) {
      inFence = inFence === false;
    }
    const opensComment = inFence === false && line.includes('<!--');
    if (opensComment) {
      inComment = true;
    }
    if (inComment) {
      if (line.includes('-->')) {
        inComment = false;
      }
      if (paragraph.length > 0) {
        break;
      }
      continue;
    }
    const trimmed = line.trim();
    const isProse = inFence === false && trimmed !== '' && NOT_PROSE.test(trimmed) === false;
    if (isProse) {
      paragraph.push(trimmed);
    } else if (paragraph.length > 0) {
      break;
    }
  }
  if (paragraph.length === 0) {
    throw new AgentDocsError([`${path} needs a one-paragraph summary under its title.`]);
  }
  return { title, note: paragraph.join(' ').replace(MARKDOWN_LINK, '$1') };
}
