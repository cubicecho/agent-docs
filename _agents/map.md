# Map

Where things are in `@cubicecho/agent-docs`. This file lives at `_agents/map.md` and describes the
code as it is on this branch. What the concepts are is in [domain-model.md](domain-model.md); why it
is shaped this way, in [decisions/](decisions/). Every path in it is written from the repo root,
folders with a trailing slash, so tools can follow it to the code.

## Packages

| Package | Is | Depends on |
|---|---|---|
| `.` (`@cubicecho/agent-docs`) | the `agent-docs` CLI (`llms`, `check`), the library behind it, and the `agent-docs` skill it ships | `oxc-parser`, the one runtime dependency, pinned to an exact version; everything else is Node built-ins. Not a monorepo. |

## Folders

One phrase per folder: the concept it holds.

| Folder | Holds |
|---|---|
| `src/core/` | reading package.json, `_agents/llms.json` and the docs folder; the error type |
| `src/markdown/` | GitHub anchors, link extraction, frontmatter, a page's title and summary |
| `src/exports/` | reading TypeScript: comments, doc summaries, declarations, `exports` entries, the export index |
| `src/llms/` | planning, writing and checking llms.txt and the generated export pages |
| `src/check/` | the twelve `check` rules |
| `src/cli/` | argument handling; `src/bin.ts` is the executable |
| `tests/` | vitest, in folders named after the `src/` folders they test; `tests/smoke/` reads the sibling repos read-only when they exist, and is skipped elsewhere |
| `tests/fixtures/` | sample packages the tests read; never linted or type-checked |
| `_agents/` | the project notes (this folder), `llms.json` (the config `llms` and `check` read), and `docs/`: the consumer pages that ship |
| `skill/` | the `agent-docs` skill, shipped; `skill/evals/` holds its tests and is left out of the package |
| `.claude/skills/agent-docs/` | a pointer to `skill/`, for agents in this repo |
| `.github/` | the CI and release workflows |

`src/defaults.ts` holds the tunables (the size limits, the folder names), `src/consts.ts` the facts.

## Entry points

| Entry | Starts or exposes |
|---|---|
| `src/bin.ts` | the `agent-docs` executable; builds to `dist/bin.js`, which package.json `bin` names |
| `src/index.ts` | the package's public exports: `checkAgentDocs`, `runCli`, `ExitCode`, `loadLlmsConfig`, `AgentDocsError`, `LAYOUT_DEFAULTS`, `LIMIT_DEFAULTS`, `firstSentence`, `summarize`, `ExportPlacement`, `planLlms`, `findStaleFiles`, `writeLlms`, and their types |
| `agent-docs llms`, `agent-docs check` | the two commands, dispatched by `src/cli/run.ts::runCli` |

## Outside systems

| System | Direction | Through |
|---|---|---|
| npm registry | write: the published package | `prepack` in package.json and semantic-release in `.github/workflows/release.yml`, publishing through npm trusted publishing (OIDC) |
| GitHub Actions | reads and runs: CI checks every push and pull request with the built `dist/bin.js` | `.github/workflows/ci.yml` |
| `libs/discovery-core`, `libs/mcp-discovery` | read-only, when they exist on the machine | `tests/smoke/sibling-repos.test.ts`, skipped elsewhere |

## Generated and vendored

Not edited by hand.

| Path | Made by | In git |
|---|---|---|
| `llms.txt` | `agent-docs llms`; `prepack` runs it for every publish | no — gitignored |
| `_agents/docs/exports/` | `agent-docs llms`, when the export index is over the limit | no — gitignored |
| `dist/` | `npm run build` (tsc) | no — gitignored |

## Deployment

| Environment | Runs on | Released by |
|---|---|---|
| npm registry | Node >= 22.12 (`engines`); CI runs Node 26 | semantic-release on `main`, after CI passes; a manual dispatch can publish a named version |