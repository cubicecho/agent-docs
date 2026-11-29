/**
 * Generates and checks the agent docs a package ships.
 *
 * `planLlms` works out llms.txt from the `_agents/docs/` pages and, for TypeScript, the doc comments behind each
 * package.json `exports` entry; `writeLlms` writes it and `findStaleFiles` compares it with the committed copy.
 * `checkAgentDocs` checks the README, AGENTS.md, links, page sizes and package contents against the standard. The
 * `agent-docs` command runs the same functions.
 */

export { type CheckResult, checkAgentDocs } from './check/check-agent-docs.ts';
export { type CliOutput, ExitCode, runCli } from './cli/run.ts';
export { type LlmsConfig, loadLlmsConfig } from './core/config.ts';
export { AgentDocsError } from './core/errors.ts';
export { LAYOUT_DEFAULTS, type LayoutSettings, LIMIT_DEFAULTS, type LimitSettings } from './defaults.ts';
export { firstSentence, summarize } from './exports/summary.ts';
export { ExportPlacement, type GeneratedFile, type LlmsOptions, type LlmsPlan, planLlms } from './llms/plan.ts';
export { findStaleFiles, writeLlms } from './llms/sync.ts';
