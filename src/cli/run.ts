import { checkAgentDocs } from '../check/check-agent-docs.ts';
import { LLMS_FILE } from '../consts.ts';
import { AgentDocsError } from '../core/errors.ts';
import { LIMIT_DEFAULTS } from '../defaults.ts';
import { ExportPlacement, planLlms } from '../llms/plan.ts';
import { findStaleFiles, writeLlms } from '../llms/sync.ts';

/** Where the CLI prints. */
export interface CliOutput {
  /** Prints one line of normal output. */
  out: (line: string) => void;
  /** Prints one line of problems or usage. */
  err: (line: string) => void;
}

/** The process exit codes the CLI returns. */
export const ExitCode = {
  /** Everything passed or was written. */
  Ok: 0,
  /** At least one problem, or a usage error. */
  Failed: 1,
} as const;
export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];

const USAGE = [
  'Usage: agent-docs <command> [options]',
  '',
  'Commands:',
  '  llms               Write llms.txt (and any generated export pages) in the current folder.',
  '  llms --check       Exit 1 if llms.txt or an export page is missing or stale. For CI.',
  '  llms --stdout      Print what llms would write, and write nothing.',
  '  llms --base-url <url>  Add a "Base URL:" line, for a copy served from a site.',
  '  check              Check the package against the agent docs standard. Changes nothing.',
  '  help               Print this message.',
].join('\n');

/**
 * Runs one CLI command against a package.
 *
 * @param argv - The arguments after the program name.
 * @param cwd - The package root.
 * @param output - Where to print.
 * @returns The exit code: 1 with one line per problem, 0 otherwise.
 */
export function runCli(argv: readonly string[], cwd: string, output: CliOutput): ExitCode {
  const [command, ...rest] = argv;
  try {
    if (command === 'llms') {
      return runLlms(rest, cwd, output);
    }
    if (command === 'check') {
      return runCheck(rest, cwd, output);
    }
    const isHelp = command === 'help' || command === '--help' || command === '-h';
    if (isHelp) {
      output.out(USAGE);
      return ExitCode.Ok;
    }
    output.err(command === undefined ? 'agent-docs: name a command.' : `agent-docs: unknown command "${command}".`);
    output.err(USAGE);
    return ExitCode.Failed;
  } catch (error) {
    if (error instanceof AgentDocsError) {
      const prefix = command === 'llms' ? 'agent-docs llms' : 'agent-docs';
      for (const problem of error.problems) {
        output.err(`${prefix}: ${problem}`);
      }
      return ExitCode.Failed;
    }
    throw error;
  }
}

/**
 * `agent-docs llms`: writes, checks or prints llms.txt.
 *
 * @param args - The options after `llms`.
 * @param cwd - The package root.
 * @param output - Where to print.
 * @returns The exit code.
 * @throws {@link AgentDocsError} If an option is wrong or the docs can't be indexed.
 */
function runLlms(args: readonly string[], cwd: string, output: CliOutput): ExitCode {
  const known = new Set(['--check', '--stdout', '--base-url']);
  const baseUrlIndex = args.indexOf('--base-url');
  const baseUrl = baseUrlIndex === -1 ? undefined : args[baseUrlIndex + 1];
  const isBaseUrlValue = (index: number): boolean => baseUrlIndex !== -1 && index === baseUrlIndex + 1;
  const unknown = args.filter((arg, index) => known.has(arg) === false && isBaseUrlValue(index) === false);
  const problems = unknown.map((arg) => `unknown option "${arg}": see "agent-docs help".`);
  const lacksBaseUrl = baseUrlIndex !== -1 && (baseUrl === undefined || baseUrl.startsWith('--'));
  if (lacksBaseUrl) {
    problems.push('--base-url needs a URL after it.');
  }
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  const plan = planLlms({ root: cwd, baseUrl });
  if (args.includes('--stdout')) {
    for (const file of plan.files) {
      output.out(plan.files.length > 1 ? `==> ${file.path} <==\n${file.content}` : file.content);
    }
    return ExitCode.Ok;
  }
  const pageCount = plan.files.length - 1;
  const pagesNote = plan.placement === ExportPlacement.Pages ? ` and ${pageCount} export pages` : '';
  if (args.includes('--check')) {
    const stale = findStaleFiles(cwd, plan);
    if (stale.length > 0) {
      throw new AgentDocsError(stale);
    }
    output.out(`agent-docs llms: ${LLMS_FILE}${pagesNote} up to date.`);
    return ExitCode.Ok;
  }
  writeLlms(cwd, plan);
  output.out(`agent-docs llms: wrote ${LLMS_FILE}${pagesNote}.`);
  if (plan.placement === ExportPlacement.Pages) {
    output.out(
      `agent-docs llms: the export index is over ${LIMIT_DEFAULTS.llmsLimitKb} KB, so it went to its own pages.`,
    );
  }
  if (plan.undocumented.length > 0) {
    output.out(`agent-docs llms: no doc comment on ${plan.undocumented.join(', ')}.`);
  }
  return ExitCode.Ok;
}

/**
 * `agent-docs check`: checks the package against the standard.
 *
 * @param args - The options after `check`; there are none.
 * @param cwd - The package root.
 * @param output - Where to print.
 * @returns The exit code.
 * @throws {@link AgentDocsError} If an option is given, or with one line per problem.
 */
function runCheck(args: readonly string[], cwd: string, output: CliOutput): ExitCode {
  if (args.length > 0) {
    throw new AgentDocsError([`check takes no options, got "${args.join(' ')}".`]);
  }
  const { problems, pageCount } = checkAgentDocs(cwd);
  if (problems.length > 0) {
    throw new AgentDocsError(problems);
  }
  output.out(`agent-docs: ${pageCount} pages, each within ${LIMIT_DEFAULTS.pageLimitKb} KB; every link resolves.`);
  return ExitCode.Ok;
}
