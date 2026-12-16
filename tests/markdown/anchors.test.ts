import { slug as githubSlug } from 'github-slugger';
import { describe, expect, it } from 'vitest';
import { headings, links, slug } from '../../src/markdown/anchors.ts';

describe('slug', () => {
  it.each([
    'Install',
    'Getting started: the CLI',
    'Ask first (and why)',
    'snake_case and kebab-case',
    'Use `--base-url`',
    'Café crème',
    'Café with a combining accent',
    'क्षत्रिय',
    '日本語の見出し',
    'Emoji 🚀 launch',
    'Spaced   out',
    'Ends with a dot.',
    'C++ & C# — compared',
  ])('anchors %j as github-slugger does', (heading) => {
    expect(slug(heading)).toBe(githubSlug(heading));
  });

  it('reduces links, emphasis, code and HTML to their text first', () => {
    expect(slug('[Install](01-install.md) the **CLI**')).toBe('install-the-cli');
    expect(slug('Read `a.b` and <kbd>Ctrl</kbd>')).toBe('read-ab-and-ctrl');
    expect(slug('Keep snake_case_names, drop __bold__')).toBe('keep-snake_case_names-drop-bold');
  });
});

describe('headings', () => {
  it('reads # and underlined headings, and skips fences of either kind', () => {
    const text = [
      '# Title',
      '',
      'Setext two',
      '----------',
      '',
      '~~~',
      '## Not a heading',
      '~~~',
      '````md',
      '```',
      '## Still not',
      '```',
      '````',
      '## Closed #',
      '',
      '- a list item',
      '---',
    ].join('\n');
    expect(headings(text)).toEqual([
      { level: 1, anchor: 'title', line: 0 },
      { level: 2, anchor: 'setext-two', line: 2 },
      { level: 2, anchor: 'closed', line: 13 },
    ]);
  });

  it('numbers repeats the way GitHub does', () => {
    const anchors = headings('## Foo\n## Foo\n## Foo-1\n').map((heading) => heading.anchor);
    expect(anchors).toEqual(['foo', 'foo-1', 'foo-1-1']);
  });
});

describe('links', () => {
  it('reads titles, angle brackets and reference definitions, and skips code', () => {
    const text = [
      'See [a](a.md "A page"), [b](<b c.md>) and ![img](i.png).',
      'Not `[code](x.md)`.',
      '[ref]: ./ref.md#part',
      '```',
      '[fenced](f.md)',
      '```',
    ].join('\n');
    expect(links(text)).toEqual(['a.md', 'b c.md', 'i.png', './ref.md#part']);
  });
});

describe('frontmatter', () => {
  const page = '---\nname: sample\ndescription: x\n---\n\n# Sample\n\n## Use\n\n[a](a.md)\n';

  it('is not read as a setext heading', () => {
    expect(headings(page).map((heading) => heading.anchor)).toEqual(['sample', 'use']);
  });

  it('keeps a "---" later in the file as an underline', () => {
    expect(headings('Intro\n---\n').map((heading) => heading.anchor)).toEqual(['intro']);
  });

  it('holds no links', () => {
    expect(links('---\nurl: "[x](gone.md)"\n---\n[a](a.md)\n')).toEqual(['a.md']);
  });
});
