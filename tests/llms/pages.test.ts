import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AgentDocsError, ExportPlacement, planLlms } from '../../src/index.ts';
import { copyFixture, fixture } from '../fixture.ts';

/**
 * The llms.txt a plan writes.
 *
 * @param root - Package root.
 * @param baseUrl - Optional base URL.
 * @returns Its text.
 */
function llmsFor(root: string, baseUrl?: string): string {
  return planLlms({ root, baseUrl }).files[0].content;
}

/**
 * The problems a failing plan reports.
 *
 * @param root - Package root.
 * @returns Its problem lines.
 */
function problemsFor(root: string): readonly string[] {
  try {
    planLlms({ root });
  } catch (error) {
    if (error instanceof AgentDocsError) {
      return error.problems;
    }
    throw error;
  }
  throw new Error('expected the plan to fail');
}

describe('page indexing', () => {
  it('lists every page under Docs or its folder, as the skill script does', () => {
    expect(llmsFor(fixture('pages'))).toBe(
      [
        '# pages-fixture',
        '',
        '> A package whose agent docs are only pages.',
        '',
        'Agent-facing docs for pages-fixture, one task or concept per page. Generated from _agents/docs/ by @cubicecho/agent-docs; edit the pages, not this file.',
        '',
        '## Docs',
        '',
        '- [Install](_agents/docs/01-install.md): Install it with npm and call `init()` once, before anything else.',
        '- [Common mistakes](_agents/docs/common-mistakes.md): The mistakes people make, each with its fix; see install first.',
        '',
        '## Reference',
        '',
        '- [API](_agents/docs/03-reference/api.md): Every function, by name.',
        '',
        '## How-to guides',
        '',
        '- [Setup](_agents/docs/guides/01-setup.md): Set it up once per process.',
        '- [Sessions](_agents/docs/guides/02-sessions.md): Sessions last an hour.',
        '',
        '## Elsewhere',
        '',
        '- [Site](https://example.com/): the human docs.',
        '',
      ].join('\n'),
    );
  });

  it('indexes no exports for a package without TypeScript source', () => {
    expect(planLlms({ root: fixture('pages') }).placement).toBe(ExportPlacement.None);
  });

  it('adds a Base URL line under the summary', () => {
    expect(llmsFor(fixture('pages'), 'https://example.com/pkg/')).toContain(
      '> A package whose agent docs are only pages.\n\nBase URL: https://example.com/pkg/\n\n',
    );
  });

  it('skips a multi-line HTML comment and keeps link text in a summary', () => {
    expect(llmsFor(fixture('pages'))).toContain('The mistakes people make, each with its fix; see install first.');
  });

  it('reads the pages from docsDir', () => {
    const root = copyFixture('pages');
    mkdirSync(join(root, 'skill'));
    writeFileSync(join(root, 'skill', 'use.md'), '# Use\n\nHow to use it.\n');
    writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ docsDir: 'skill' }));
    const llms = llmsFor(root);
    expect(llms).toContain('- [Use](skill/use.md): How to use it.');
    expect(llms).toContain('Generated from skill/');
    expect(llms).not.toContain('_agents/docs/01-install.md');
  });

  it('takes title and summary from llms.json over the manifest', () => {
    const root = copyFixture('pages');
    writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ title: 'Mine', summary: 'Its summary.' }));
    expect(llmsFor(root)).toMatch(/^# Mine\n\n> Its summary\.\n/);
  });

  it('reads the title from haxelib.json when there is no package.json', () => {
    expect(llmsFor(fixture('haxelib'))).toMatch(/^# demo\.ds\n\n> Data structures for Haxe\.\n/);
  });

  it('reports every page without a title or summary, one line each', () => {
    const root = copyFixture('pages');
    writeFileSync(join(root, '_agents', 'docs', 'untitled.md'), 'No heading here.\n');
    writeFileSync(join(root, '_agents', 'docs', 'empty.md'), '# Empty\n\n- only a list\n');
    expect(problemsFor(root)).toEqual([
      '_agents/docs/empty.md needs a one-paragraph summary under its title.',
      '_agents/docs/untitled.md has no "# Title" line: start the page with one.',
    ]);
  });

  it('fails when there are no pages and nothing else to index', () => {
    const root = copyFixture('pages');
    writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ docsDir: 'nowhere' }));
    expect(problemsFor(root)).toEqual(['nowhere/ has no pages: write the agent docs there first.']);
  });

  it('fails on a bad llms.json field', () => {
    const root = copyFixture('pages');
    writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ docsDir: 3, exports: 'no' }));
    expect(problemsFor(root)).toEqual([
      '_agents/llms.json "docsDir" must be a string.',
      '_agents/llms.json "exports" must be true or false.',
    ]);
  });
});
