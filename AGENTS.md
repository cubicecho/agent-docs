# AGENTS.md

`@cubicecho/agent-docs`: the `agent-docs` CLI (`llms`, `check`) and the functions behind it. Node >= 22, ESM,
TypeScript, one runtime dependency: `oxc-parser`, pinned to an exact version, reads TypeScript. Everything else is
Node built-ins.

The generic rules (TypeScript, Biome, doc comments, commits and releases) are in the `cubicecho_typescript`
skill, the code rules in `coding-standards`, and the docs standard this package enforces in
`agent-docs-standards`. This file holds only what is true of this repo.

## Commands

| | |
| --- | --- |
| `npm run check` | `check:biome`, `check:types`, then this repo's own `llms` and `docs:check` |
| `npm test` | vitest, one pass |
| `npm run build` | emits `dist/` (the CLI is `dist/bin.js`) |
| `npm run llms` | regenerates `llms.txt` from `_agents/docs/` and `src/` doc comments; it is gitignored, and `prepack` writes it for each publish |

`llms` and `docs:check` run the CLI from source (`node src/bin.ts`); CI runs the built
`dist/bin.js` instead.

## Layout

| Folder | Holds |
| --- | --- |
| `src/core` | reading package.json, `_agents/llms.json` and the docs folder; the error type |
| `src/markdown` | GitHub anchors, link extraction, frontmatter, a page's title and summary |
| `src/exports` | reading TypeScript: comments, doc summaries, declarations, `exports` entries, the export index |
| `src/llms` | planning, writing and checking llms.txt and the generated export pages |
| `src/check` | the twelve `check` rules |
| `src/cli` | argument handling; `src/bin.ts` is the executable |
| `tests/fixtures` | sample packages the tests read; never linted or type-checked |

`defaults.ts` holds the tunables (the 25 KB and 100-line limits, folder names), `consts.ts` the facts.

`tests/smoke` reads the sibling repos `libs/discovery-core` and `libs/mcp-discovery` when they exist,
read-only, and is skipped elsewhere.

## Always

- Run `npm run check && npm test` before committing.
- Keep every problem message one line that names the file and says what to change.
- Update `_agents/docs/` and rerun `npm run llms` when a command, option, rule or message changes.
- Keep the TypeScript reader throwing on what it can't read: an index that quietly drops an export is the bug
  this package replaced.

## Ask first

- Adding any runtime dependency.
- Changing how pages are listed in llms.txt: the links and notes must stay as the skill's script wrote them.
- Adding, removing or loosening a `check` rule, or changing a default in `defaults.ts`.

## Never

- Write into another repo, including from a test: smoke tests use `planLlms` or `--stdout`.
- Edit `llms.txt` by hand, or write the package version in prose.
- Add AI attribution to commits.
