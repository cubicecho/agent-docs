# AGENTS.md

`@cubicecho/agent-docs`: the `agent-docs` CLI (`llms`, `check`), the functions behind it, and the `agent-docs`
skill that applies them, which lives here in `skill/` and ships in the package. Node >= 22.12, ESM,
TypeScript, one runtime dependency: `oxc-parser`, pinned to an exact version, reads TypeScript. Everything else is
Node built-ins.

The generic rules (TypeScript, Biome, doc comments, commits and releases) are in the `cubicecho_typescript`
skill and the code rules in `coding-standards`. The docs standard this package enforces is its own skill, in
`skill/`. This file holds only what is true of this repo.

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

A TypeScript ESM package: `src/` holds the CLI and the library, `skill/` the shipped skill,
`_agents/` the project notes and the consumer docs. The folder table is in [_agents/map.md](_agents/map.md).

## Always

- Run `npm run check && npm test` before committing.
- Keep every problem message one line that names the file and says what to change.
- Update `_agents/docs/` and rerun `npm run llms` when a command, option, rule or message changes.
- Keep tool facts (options, rules, messages) in `_agents/docs/` and link them from `skill/`: the skill says what to
  do and why, the pages what the tool does. Change the skill when the standard or a workflow changes.
- Edit the skill in `skill/`, never in `.claude/skills/`; the skills server copy is synced from `skill/` on main.
- Keep the TypeScript reader throwing on what it can't read: an index that quietly drops an export is the bug
  this package replaced.

## Ask first

- Adding any runtime dependency.
- Changing how pages are listed in llms.txt: repos that moved onto this package from the old copied scripts
  rely on the same links and notes.
- Adding, removing or loosening a `check` rule, or changing a default in `defaults.ts`.

## Never

- Write into another repo, including from a test: smoke tests use `planLlms` or `--stdout`.
- Edit `llms.txt` by hand, or write the package version in prose.
- Add AI attribution to commits.

## Project notes

- [Vision](_agents/vision.md): what this is for, and what it won't do.
- [Domain model](_agents/domain-model.md): concepts, actors, invariants, glossary.
- [Map](_agents/map.md): where things are, and what ships.
- [Decisions](_agents/decisions/): why things are the way they are.
