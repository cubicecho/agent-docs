import { describe, expect, it } from 'vitest';
import { frontmatter } from '../../src/markdown/frontmatter.ts';

describe('frontmatter', () => {
  it('reads plain, quoted, folded and literal values', () => {
    const text = [
      '---',
      'name: sample',
      'title: "A \\"quoted\\" title"',
      "note: 'It''s fine'",
      'description: >-',
      '  Does the work.',
      '  Load it first.',
      'steps: |',
      '  one',
      '  two',
      'plain: starts here',
      '  and goes on',
      '---',
      '# Body',
    ].join('\n');
    expect(frontmatter(text)).toEqual({
      name: 'sample',
      title: 'A "quoted" title',
      note: "It's fine",
      description: 'Does the work. Load it first.',
      steps: 'one\ntwo',
      plain: 'starts here and goes on',
    });
  });

  it('reads an empty value as an empty string', () => {
    expect(frontmatter('---\nname:\n---\n')).toEqual({ name: '' });
  });

  it('returns undefined without an opening or a closing line', () => {
    expect(frontmatter('# Title\n---\nname: x\n---\n')).toBeUndefined();
    expect(frontmatter('---\nname: x\n')).toBeUndefined();
  });
});
