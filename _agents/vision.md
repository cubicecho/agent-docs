# Vision

What `@cubicecho/agent-docs` is for. This file lives at `_agents/vision.md`. It is the user's statement
of purpose: change a goal or a non-goal only with their agreement. What the project is
made of is in [domain-model.md](domain-model.md); where its code is, in [map.md](map.md).

## Purpose

Generates and checks the docs a package ships for AI coding agents: `llms` writes `llms.txt` from
the pages in `_agents/docs/` and, for a TypeScript package, from the doc comments behind every
`package.json` `exports` entry, and `check` holds the README, AGENTS.md, links, page sizes and
package contents to the agent docs standard. It exists because every repo had its own copy of the
generator and the copies drifted — some indexed only `src/index.ts` and missed subpath entries, and
all of them cut a summary short. One package, one set of fixes.

## Who uses it

| Who | Uses it to |
|---|---|
| Package maintainers | run `llms` and `check` locally and in CI, so their agent docs stay complete and to the standard |
| npm and semantic-release | write `llms.txt` at pack time, so a publish never ships a stale index |
| The CI of the repos that use it | run the built CLI as it is: exit 1 with one line per problem |
| AI coding agents in consuming repos | read the shipped `llms.txt`, `_agents/docs/` pages and skill to use the package correctly |

## Goals

- One package, one set of fixes: a repo that needs the generator installs it instead of copying a script that drifts.
- Every problem message is one line that names the file and says what to change, so CI runs the commands as they are.
- The export index is generated from code, never hand-written: the doc comments are the API reference.
- The standard is checkable: `check` enforces the agent docs standard, so docs cannot quietly rot.

## Non-goals

What it deliberately does not do, and what does instead.

- Not a docs site or a README generator for people: the README stays for people, and the pages' content is the author's to write; the tool indexes the pages and checks their shape, links and size.
- Not a linter or formatter for code: Biome and the `cubicecho_typescript` skill own code style; this checks docs.
- Doesn't index a package whose build doesn't mirror `src/`: set `"exports": false` in `_agents/llms.json` instead.
- Doesn't replace the standard: the `agent-docs` skill in `skill/` says what to do and why; the pages in `_agents/docs/` say what the tool does.

## Stage

**In use.** Published on npm, and its output is a contract: repos that moved onto this package from
the old copied scripts rely on the same links and notes in llms.txt (AGENTS.md, "Ask first"), and
`tests/smoke/` reads two of them (`libs/discovery-core`, `libs/mcp-discovery`) read-only when they
exist on the machine. A change here needs `npm run check && npm test` to pass, and changing how
pages are listed in llms.txt is an "Ask first" item.