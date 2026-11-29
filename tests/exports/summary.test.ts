import { describe, expect, it } from 'vitest';
import { firstSentence, summarize } from '../../src/index.ts';

describe('firstSentence', () => {
  it.each([
    [
      "Discovers the MCP servers an AI Catalog lists, wherever the catalog is served (e.g. an mDNS host's `catalogUrl`). More.",
      "Discovers the MCP servers an AI Catalog lists, wherever the catalog is served (e.g. an mDNS host's `catalogUrl`).",
    ],
    ['Maps a reason, i.e. a word. Second.', 'Maps a reason, i.e. a word.'],
    ['Reads a key, e.g., the first. Second.', 'Reads a key, e.g., the first.'],
    ['Compares one vs. another. Second.', 'Compares one vs. another.'],
    ['Lists `a`, `b`, etc. and more. Second.', 'Lists `a`, `b`, etc. and more.'],
    ['Lists `a`, `b`, etc. Second.', 'Lists `a`, `b`, etc.'],
    ['Calls `x. y` first. Second.', 'Calls `x. y` first.'],
    ['Ends on Node 22. Second.', 'Ends on Node 22.'],
    ['Asks why? Then answers.', 'Asks why?'],
    ['Quotes "a thing." Then stops.', 'Quotes "a thing."'],
    ['No sentence end at all', 'No sentence end at all'],
  ])('%s', (text, expected) => {
    expect(firstSentence(text)).toBe(expected);
  });
});

describe('summarize', () => {
  it('reads only the first paragraph, and never the tags', () => {
    expect(summarize(['One line', 'wrapped.', '', 'Second paragraph.'])).toBe('One line wrapped.');
    expect(summarize(['Summary', '@param x - Not part of it.'])).toBe('Summary');
  });

  it('reduces TSDoc and markdown links to their text', () => {
    expect(summarize(['Uses {@link Foo}, {@link Bar | the bar} and [docs](https://x.y/z.md).'])).toBe(
      'Uses Foo, the bar and docs.',
    );
  });

  it('is empty for a comment with only tags', () => {
    expect(summarize(['@internal'])).toBe('');
  });
});
