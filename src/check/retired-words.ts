import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { numberedProseLines } from '../markdown/anchors.ts';

/** The domain model, whose "Retired words" table lists the words docs may no longer use. */
const DOMAIN_MODEL = '_agents/domain-model.md';
/** The folder of the project notes that are read for retired words. */
const NOTES_DIR = '_agents';
/** Notes that name retired words on purpose: the domain model lists them, and the ledger's items rename them. */
const NOTES_THAT_NAME_THEM = ['domain-model.md', 'coding-standards-todos.md'];
/** Files at the package root that are read for retired words, beside the pages and the notes. */
const ROOT_FILES = ['README.md', 'AGENTS.md'];
const SECTION_HEADING = /^##\s+Retired words\s*$/i;
/** A heading that ends the section: the next `#` or `##`. */
const SECTION_END = /^#{1,2}\s/;
const TABLE_ROW = /^\s*\|(.*)\|\s*$/;
const SEPARATOR_ROW = /^[\s|:-]+$/;
const CODE_SPAN = /`[^`]*`/g;
const LINK_TARGET = /\]\([^)]*\)/g;
/** What may not touch a retired word for it to count as the whole word. */
const WORD_CHARACTER = '[\\p{L}\\p{N}_]';

/** A word the domain model retired, and the word to write instead. */
interface RetiredWord {
  /** The retired form, as the table lists it. */
  word: string;
  /** The glossary's word for it. */
  replacement: string;
  /** Matches the retired form as a whole word, in any case. */
  pattern: RegExp;
}

/**
 * Rule 11: no doc uses a word the domain model retired.
 *
 * @param root - Package root.
 * @param pages - Absolute page paths.
 * @returns One line per use of a retired word, and one per table row that can't be read; none without a domain
 * model or its "Retired words" section.
 *
 * @remarks
 * The README, AGENTS.md, the pages and the project notes directly in `_agents/` are read. The domain model and the
 * ledger name the old words on purpose, and decision records are never rewritten, so they are left out. Code fences,
 * code spans and link targets are skipped: code may still use an old name while a rename is under way.
 */
export function retiredWordProblems(root: string, pages: readonly string[]): string[] {
  const modelPath = join(root, DOMAIN_MODEL);
  if (existsSync(modelPath) === false) {
    return [];
  }
  const { words, problems } = readRetiredWords(readFileSync(modelPath, 'utf8'));
  const rootFiles = ROOT_FILES.map((file) => join(root, file)).filter((file) => existsSync(file));
  const files = new Set([...rootFiles, ...pages, ...noteFiles(root)]);
  for (const file of files) {
    for (const line of numberedProseLines(readFileSync(file, 'utf8'))) {
      const prose = line.text.replace(CODE_SPAN, '').replace(LINK_TARGET, ']');
      for (const { word, replacement, pattern } of words) {
        if (pattern.test(prose)) {
          problems.push(
            `${relative(root, file)}:${line.number} uses "${word}", which the domain model retired: write "${replacement}" instead.`,
          );
        }
      }
    }
  }
  return problems;
}

/**
 * Reads the domain model's "Retired words" table.
 *
 * @param model - The domain model's text.
 * @returns Each retired form with its replacement, and one problem per row missing either.
 *
 * @remarks
 * The table's first column lists one or more retired forms, separated by commas (`login, logins`); the second holds
 * the word to use. The first row of the table is its header. Backticks and quotes around each word are ignored.
 */
function readRetiredWords(model: string): { words: RetiredWord[]; problems: string[] } {
  const words: RetiredWord[] = [];
  const problems: string[] = [];
  let isInSection = false;
  let isHeaderNext = true;
  for (const line of numberedProseLines(model)) {
    if (SECTION_HEADING.test(line.text)) {
      isInSection = true;
      continue;
    }
    if (isInSection && SECTION_END.test(line.text)) {
      break;
    }
    const row = isInSection ? TABLE_ROW.exec(line.text) : null;
    if (row === null) {
      isHeaderNext = true;
      continue;
    }
    const isSkipped = isHeaderNext || SEPARATOR_ROW.test(row[1]);
    isHeaderNext = false;
    if (isSkipped) {
      continue;
    }
    const [retired = '', cell = ''] = row[1].split('|');
    const forms = retired
      .split(',')
      .map(withoutQuotes)
      .filter((form) => form !== '');
    const replacement = withoutQuotes(cell);
    if (forms.length === 0 || replacement === '') {
      problems.push(
        `${DOMAIN_MODEL}:${line.number} has a "Retired words" row without both a retired word and the word to use: fill in both columns.`,
      );
      continue;
    }
    words.push(...forms.map((word) => ({ word, replacement, pattern: wholeWord(word) })));
  }
  return { words, problems };
}

/**
 * A word from a table cell, without the spaces, backticks or quotes around it.
 *
 * @param text - The raw text.
 * @returns The word.
 */
function withoutQuotes(text: string): string {
  return text.trim().replace(/^[`"']+|[`"']+$/g, '');
}

/**
 * A pattern that finds a word as a whole word, in any case, whatever the spacing between its parts.
 *
 * @param word - The word or phrase.
 * @returns The pattern.
 */
function wholeWord(word: string): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?<!${WORD_CHARACTER})${escaped}(?!${WORD_CHARACTER})`, 'iu');
}

/**
 * The project notes directly in `_agents/`, without the ones that name retired words on purpose.
 *
 * @param root - Package root.
 * @returns Absolute paths; empty when the folder is absent.
 */
function noteFiles(root: string): string[] {
  const dir = join(root, NOTES_DIR);
  if (existsSync(dir) === false) {
    return [];
  }
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md') && NOTES_THAT_NAME_THEM.includes(name) === false)
    .map((name) => join(dir, name))
    .filter((path) => statSync(path).isFile());
}
