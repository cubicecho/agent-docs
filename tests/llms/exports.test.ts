import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AgentDocsError, ExportPlacement, planLlms } from '../../src/index.ts';
import { copyFixture, fixture } from '../fixture.ts';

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

/**
 * The `##` section of a llms.txt with a given heading, up to the next one.
 *
 * @param llms - The llms.txt text.
 * @param heading - The heading text, without `## `.
 * @returns The section's lines after its heading, blank lines dropped.
 */
function section(llms: string, heading: string): string[] {
  const start = llms.indexOf(`## ${heading}\n`);
  expect(start).toBeGreaterThan(-1);
  const body = llms.slice(start + heading.length + 4);
  const end = body.indexOf('\n## ');
  return (end === -1 ? body : body.slice(0, end)).split('\n').filter((line) => line !== '');
}

describe('export index', () => {
  const plan = planLlms({ root: fixture('exports-multi') });
  const llms = plan.files[0].content;

  it('gives each package.json exports entry its own section, after the pages', () => {
    const headings = llms.split('\n').filter((line) => line.startsWith('## '));
    expect(headings).toEqual([
      '## Docs',
      '## Exports: @demo/multi',
      '## Exports: @demo/multi/mdns',
      '## Exports: @demo/multi/spec/columns',
    ]);
    expect(plan.placement).toBe(ExportPlacement.Inline);
  });

  it('states the Node range and the peers', () => {
    expect(llms).toContain('Requires Node >=22. Peer dependencies: `zod` >=4.1, `bonjour-service` >=1.4 (optional).');
  });

  it('follows re-exports, aliases, export * and namespaces to the doc comment', () => {
    expect(section(llms, 'Exports: @demo/multi')).toEqual([
      'Advertise and discover demo servers.',
      '- `Discovery` (type): What `discoverCatalog` found.',
      "- `discoverCatalog`: Discovers the servers a catalog lists, wherever the catalog is served (e.g. an mDNS host's `catalogUrl`).",
      '- `Thing` (type): A thing, declared as an interface and re-exported without `type`.',
      '- `FinishReason`: Why a turn ended: `stop`, `length`, etc.',
      '- `aliased`: Renames a FinishReason, i.e. maps it to a label.',
      '- `fromAll`: Reached through `export *`; see the guide for more.',
      '- `bare`',
      '- `helpers`: Small helpers, grouped under one namespace.',
      '- `VERSION`: The version this build reports, e.g. `1.0.0`.',
      '- Re-exported unchanged from `@demo/core`, which documents them: `DiscoveryError`, `FetchSettings`.',
    ]);
  });

  it('reads a subpath entry that declares its exports and hands on an imported type', () => {
    expect(section(llms, 'Exports: @demo/multi/mdns')).toEqual([
      'LAN advertising over mDNS.',
      '- `advertise`: Advertises a service vs. the default one.',
      '- `Advertisement` (type): A running advertisement.',
      '- `Shape` (type): A shape the mdns entry hands on.',
    ]);
  });

  it('names the exports that have no doc comment', () => {
    expect(plan.undocumented).toEqual(['bare (@demo/multi)', 'COLUMNS (@demo/multi/spec/columns)']);
  });

  it('falls back to src/index.ts when package.json has no exports, with no docs folder needed', () => {
    const fallback = planLlms({ root: fixture('exports-fallback') }).files[0].content;
    expect(fallback).toContain('## Exports: fallback-fixture\n\n- `hello`: Says hello.\n');
  });

  it('can be turned off in llms.json', () => {
    const root = copyFixture('exports-multi');
    writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ exports: false }));
    expect(planLlms({ root }).placement).toBe(ExportPlacement.None);
  });

  it('reports an exports entry with no source file', () => {
    const root = copyFixture('exports-multi');
    rmSync(join(root, 'src', 'mdns.ts'));
    expect(problemsFor(root)).toEqual([
      'package.json exports["./mdns"] points at ./dist/mdns.d.ts, but src/mdns.ts does not exist: build it from src/, or set "exports": false in _agents/llms.json.',
    ]);
  });

  it('reports a re-export of a missing module', () => {
    const root = copyFixture('exports-multi');
    rmSync(join(root, 'src', 'core', 'all.ts'));
    expect(problemsFor(root)).toEqual([
      'src/index.ts imports "./core/all.ts", which has no source file: fix the path.',
    ]);
  });

  it('reports an export it cannot read instead of dropping it', () => {
    const root = copyFixture('exports-multi');
    mkdirSync(join(root, 'src', 'spec'), { recursive: true });
    writeFileSync(join(root, 'src', 'spec', 'columns.ts'), 'const columns = 1;\nexport = columns;\n');
    expect(problemsFor(root)).toEqual([
      'src/spec/columns.ts:2 has an export this index can\'t read: write it as a declaration or an "export { … } from" list.',
    ]);
  });
});

describe('a name imported from another package and then exported', () => {
  it('is listed as re-exported, through a local module too, and not as undocumented', () => {
    const root = copyFixture('exports-multi');
    writeFileSync(
      join(root, 'src/mdns.ts'),
      [
        "import type { Level, Other as Renamed } from '@demo/sdk';",
        "import { viaLocal } from './via-local.ts';",
        '',
        '/** Advertises. */',
        'export function advertise(): void {}',
        '',
        'export type { Level, Renamed };',
        'export { viaLocal };',
        "export { direct } from './via-local.ts';",
        '',
      ].join('\n'),
    );
    writeFileSync(
      join(root, 'src/via-local.ts'),
      "import { viaLocal } from '@demo/sdk';\n\nexport { viaLocal };\nexport { direct } from '@demo/other';\n",
    );
    const plan = planLlms({ root });
    const section = plan.files[0].content.split('## Exports: @demo/multi/mdns')[1]?.split('\n## ')[0] ?? '';
    expect(section).toContain(
      '- Re-exported unchanged from `@demo/sdk`, which documents them: `Level`, `Renamed`, `viaLocal`.',
    );
    expect(section).toContain('- Re-exported unchanged from `@demo/other`, which documents them: `direct`.');
    expect(section).toContain('- `advertise`: Advertises.');
    expect(section.match(/`Level`/g)).toHaveLength(1);
    expect(plan.undocumented.filter((name) => name.includes('/mdns'))).toEqual([]);
  });
});

describe('a build with a folder per module format', () => {
  it('maps dist/esm and dist/cjs back to src', () => {
    const root = copyFixture('exports-multi');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: '@demo/multi',
        description: 'A dual build.',
        exports: {
          '.': { import: { types: './dist/esm/index.d.ts' }, require: { types: './dist/cjs/index.d.ts' } },
          './mdns': { require: './dist/cjs/mdns.js' },
        },
      }),
    );
    const llms = planLlms({ root }).files[0].content;
    expect(llms).toContain('## Exports: @demo/multi\n');
    expect(llms).toContain('## Exports: @demo/multi/mdns\n');
  });

  it('prefers a source folder of that name', () => {
    const root = copyFixture('exports-multi');
    mkdirSync(join(root, 'src/esm'));
    writeFileSync(join(root, 'src/esm/index.ts'), '/** Only in src/esm. */\nexport const inEsm = 1;\n');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ name: '@demo/multi', description: 'D.', exports: { '.': './dist/esm/index.js' } }),
    );
    expect(planLlms({ root }).files[0].content).toContain('- `inEsm`: Only in src/esm.');
  });
});
