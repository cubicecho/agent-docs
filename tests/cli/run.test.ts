import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ExitCode, runCli } from '../../src/index.ts';
import { copyFixture, fixture } from '../fixture.ts';

/**
 * Runs the CLI in-process and captures what it prints.
 *
 * @param argv - The arguments after the program name.
 * @param cwd - The package root.
 * @returns The exit code and the printed lines.
 */
function run(argv: string[], cwd: string): { code: ExitCode; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const code = runCli(argv, cwd, { out: (line) => out.push(line), err: (line) => err.push(line) });
  return { code, out, err };
}

describe('agent-docs llms', () => {
  it('writes llms.txt, then --check passes', () => {
    const root = copyFixture('pages');
    expect(run(['llms'], root)).toEqual({ code: ExitCode.Ok, out: ['agent-docs llms: wrote llms.txt.'], err: [] });
    expect(run(['llms', '--check'], root).code).toBe(ExitCode.Ok);
  });

  it('fails --check with one line when llms.txt is stale', () => {
    const root = copyFixture('pages');
    run(['llms'], root);
    writeFileSync(join(root, 'llms.txt'), `${readFileSync(join(root, 'llms.txt'), 'utf8')}edited\n`);
    expect(run(['llms', '--check'], root)).toEqual({
      code: ExitCode.Failed,
      out: [],
      err: ['agent-docs llms: llms.txt is stale or missing: run "npx @cubicecho/agent-docs llms" and commit it.'],
    });
  });

  it('prints with --stdout and writes nothing', () => {
    const { code, out } = run(['llms', '--stdout'], fixture('exports-fallback'));
    expect(code).toBe(ExitCode.Ok);
    expect(out[0]).toMatch(/^# fallback-fixture\n/);
  });

  it('names the undocumented exports without failing', () => {
    const { code, out } = run(['llms'], copyFixture('exports-multi'));
    expect(code).toBe(ExitCode.Ok);
    expect(out).toContain('agent-docs llms: no doc comment on bare (@demo/multi), COLUMNS (@demo/multi/spec/columns).');
  });

  it('rejects --base-url without a URL, and unknown options', () => {
    expect(run(['llms', '--base-url'], copyFixture('pages')).err).toEqual([
      'agent-docs llms: --base-url needs a URL after it.',
    ]);
    expect(run(['llms', '--chek'], copyFixture('pages')).err).toEqual([
      'agent-docs llms: unknown option "--chek": see "agent-docs help".',
    ]);
    expect(run(['llms', '--check=yes', 'extra'], copyFixture('pages')).err).toEqual([
      'agent-docs llms: unknown option "extra": see "agent-docs help".',
      'agent-docs llms: --check takes no value.',
    ]);
  });

  it('takes --base-url=<url> as well as --base-url <url>', () => {
    const { code, out } = run(['llms', '--stdout', '--base-url=https://example.com/docs/'], copyFixture('pages'));
    expect(code).toBe(ExitCode.Ok);
    expect(out.join('\n')).toContain('Base URL: https://example.com/docs/');
  });
});

describe('agent-docs check', () => {
  it('passes a package that meets the standard', () => {
    expect(run(['check'], copyFixture('check-valid'))).toEqual({
      code: ExitCode.Ok,
      out: ['agent-docs: 1 pages, each within 25 KB; every link resolves.'],
      err: [],
    });
  });

  it('prints one line per problem and exits 1', () => {
    const root = copyFixture('check-valid');
    writeFileSync(join(root, 'README.md'), '# valid\n\n[agents](AGENTS.md)\n');
    expect(run(['check'], root)).toEqual({
      code: ExitCode.Failed,
      out: [],
      err: [
        'agent-docs: README.md links to AGENTS.md relatively: npm and haxelib render the README away from the repo, so use an absolute URL.',
        'agent-docs: README.md lacks the hidden pointer: add <!-- AI agents: read llms.txt and _agents/docs/ for the full, version-matched API. --> as its first line.',
      ],
    });
  });
});

describe('usage', () => {
  it('prints help', () => {
    expect(run(['help'], fixture('pages')).out[0]).toMatch(/^Usage: agent-docs <command>/);
  });

  it('fails an unknown command', () => {
    const { code, err } = run(['lint'], fixture('pages'));
    expect(code).toBe(ExitCode.Failed);
    expect(err[0]).toBe('agent-docs: unknown command "lint".');
  });
});
