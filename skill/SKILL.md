---
name: agent-docs
description: How a published library or app documents itself so AI coding agents use it correctly while README.md stays written for people, applied and checked with the @cubicecho/agent-docs CLI (agent-docs llms, agent-docs check) — consumer docs in _agents/docs/ (one task per page, a common-mistakes page), llms.txt (llmstxt.org v2.1) generated at pack time by npm prepack or a semantic-release exec step for haxelib and gitignored, a TypeScript export index from doc comments on every package.json exports entry, a short AGENTS.md with CLAUDE.md symlinked to it, _agents/ instead of a hidden .agents/ folder, a skill shipped in skill/ with a .claude/skills pointer, shipping the docs in the npm package or haxelib zip, monorepos, Docker apps and HACS integrations, context7.json, retired words from the domain model, and the CI checks (links, page size, contents lists, package contents, generated on pack). Includes an audit checklist and GitHub issue template, and what each check message means. Use whenever adding, fixing, auditing or reviewing a README, AGENTS.md, llms.txt, _agents/docs pages or a shipped skill for a library, package, monorepo, haxelib/npm lib, Docker app or Home Assistant integration, wiring agent-docs into a repo or CI, fixing an agent-docs llms or check failure, or filing docs issues across repos, in any org (cubicecho, dropecho, personal). Not for code doc comments (TSDoc/JSDoc), which the language skill owns.
---

# Agent docs

How a published library (or app) documents itself so that AI coding agents use it correctly, while people still get a README written for them, and how `@cubicecho/agent-docs` generates and checks it. Use it to add or fix agent docs in one repo, wire the CLI into a repo, fix what it reports, audit a repo and write its issue, or review a docs change. It applies to any org and any ecosystem: npm, haxelib, Python/HACS, Docker images.

**The rule everything else follows from: people and agents get separate homes, and agent docs ship with the package.**

| Path | For | Ships in the package |
|---|---|---|
| `README.md` | People: what it is, why, install, one quick start | Yes (registries always include it) |
| `docs/` | People, optional: guides, a Pages site | No |
| `AGENTS.md` (+ `CLAUDE.md` as a symlink to it) | Agents working **in** the repo | No |
| `_agents/` (domain model, plans, notes, ledger) | Agents working in the repo | No |
| `_agents/docs/*.md` | Agents **using** the library: one task or concept per page | **Yes** |
| `llms.txt` at the package root | The index of `_agents/docs/` and the exports, generated at pack time and gitignored | **Yes** |
| `skill/` (`SKILL.md` + topic files) | Optional: a consumer workflow too long for pages (wiring, migrating) | Yes |
| `.claude/skills/<name>/SKILL.md` | A pointer to `skill/`, so agents in the repo load the same text | No |

Why `_agents/` and not `.agents/` or `docs/`: search and glob tools skip dot-folders, so a hidden folder goes unread, and `docs/` is for people. The only exception is a folder a client requires by name (`.claude/skills/`, `.agents/skills/`). An existing `.agents/` is moved with `git mv .agents _agents` in its own `docs:` commit.

## Task → load

| The work is | Load |
|---|---|
| Writing or fixing the README, AGENTS.md or `_agents/docs/` pages | `layout.md` |
| Creating or regenerating `llms.txt`, or the export index | `llms-txt.md` |
| Making the docs ship: `files`, haxelib zip, monorepos, Docker apps, HACS, `context7.json` | `packaging.md` |
| Adding the CI checks, or a repo moving off copied scripts or a committed `llms.txt` | `ci.md` |
| Shipping a skill with the package, or checking one | `skills.md` |
| `agent-docs llms` or `agent-docs check` failed | the message first: each names the file and the change. Then the tool's [checks](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/checks.md) and [common mistakes](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/common-mistakes.md) pages |
| Planning the whole docs set for a repo | `audit.md` for the survey, then `layout.md`, `packaging.md` and `ci.md` for the plan |
| Auditing a repo, writing its issue, or reviewing a docs PR | `audit.md` (it routes back to the others) |
| Checking where a rule comes from, or whether it is out of date | `references/sources.md` |

`evals/` holds this skill's own tests. Don't read it while doing the work.

**The tool's own reference** is its pages: [install](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/01-install.md), [the command and its options](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/cli.md), [`_agents/llms.json`](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/config.md), [what `check` enforces](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/checks.md) and [CI](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/ci.md). Where the package is installed, the same pages are in `node_modules/@cubicecho/agent-docs/_agents/docs/`, matching that version. This skill says what to do and why; those pages say exactly what the tool reads, writes and reports. When the two disagree, the tool's pages win.

Doc comments in code (TSDoc, Haxe `/** */`) are owned by the language skill, for example `cubicecho_typescript` `docs-comments.md`. This skill only says they must exist on every export, because the export index in llms.txt is built from them.

When a repo's own AGENTS.md contradicts this skill ("no docstrings beyond the interface", a different docs folder), don't override it silently. Put the change in the plan or issue as an "Ask first" item, with the reason.

## The minimum for a published library

Every item below is required. The topic files say how.

1. **A human README** with what and why, install per registry, one complete quick start, a "Documentation" section, and a license file beside it (`LICENSE.md` for haxelib). It starts with this hidden line, an HTML comment that GitHub and npm don't render but agents reading the raw file do:
   ```markdown
   <!-- AI agents: read llms.txt and _agents/docs/ for the full, version-matched API. -->
   ```
2. **A short AGENTS.md** with commands first, then structure and boundaries (Always / Ask first / Never). `CLAUDE.md` is a symlink to it or contains `@AGENTS.md`, never a second copy.
3. **`_agents/docs/`** pages for consumers. One page is always `common-mistakes.md`, taken from the code, tests and issues, not invented.
4. **`llms.txt`**, generated by `agent-docs llms` when the package is packed (npm `prepack`, or an `@semantic-release/exec` step before the haxelib zip) and kept out of git. Only a package installed straight from its repo (HACS, a git dependency) commits it.
5. **Shipped:** the package contains `llms.txt`, `_agents/docs/` and `skill/` when there is one, and never the rest of `_agents/`.
6. **Checked in CI:** `agent-docs llms` (or `llms --check` where llms.txt is committed, so a stale copy fails) and `agent-docs check` pass: links resolve, pages stay under 25 KB, the package contents are right. Snippets compile where the language allows.

Apps and services (Docker images, sites) follow the same layout with a lighter bar. `llms.txt` and `_agents/docs/` describe the app's API (GraphQL, MCP, HTTP) and are served from its site or image instead of a registry. HA integrations describe their entities and services. `packaging.md` has each case.

## Gotchas

These are mistakes capable sessions made without this skill:

- **Putting the agent guidance in the README.** Lists of common mistakes, do/don't rules and long recipes belong in `_agents/docs/`. The README links to them. A README that grows past a few screens is a sign the content needs to move.
- **Leaving the docs out of the package.** A tidy `docs/` that only GitHub has does nothing for an agent working in `node_modules`. Check what actually ships (`npm pack --dry-run`, the haxelib zip), not what the repo holds.
- **Relative links in the README.** npm and haxelib render the README away from the repo, so relative links break there. Use absolute URLs in the README. `llms.txt`, `_agents/docs/` and `skill/` use relative links, because they are read from the package.
- **Hand-written inventories that go stale.** A version number, a list of types or a list of exports typed into AGENTS.md or a page will drift. The export index in llms.txt is generated from the code; link to it, and never write the current version in prose.
- **Shipping all of `_agents/`.** Plans, todos and the domain model are contributor material. List `_agents/docs` (and `skill`) on their own.
- **Committing a generated `llms.txt`.** In a package that npm or a release step packs, the committed copy drifts between releases. Generate it in `prepack`, gitignore `/llms.txt`; `agent-docs check` fails a package that does otherwise. Link the README to the published copy (`https://cdn.jsdelivr.net/npm/<pkg>/llms.txt`), since GitHub won't have it.
- **Keeping a copied generator.** Several repos carried their own `scripts/llms-txt.mjs` or `scripts/check-agent-docs.mjs`, and the copies had drifted (only `src/index.ts` indexed, summaries cut at "e.g."). Delete them and use the package; `npx -y @cubicecho/agent-docs` needs only Node, not a `package.json`.
- **A second copy of a skill.** The text in `.claude/skills/<name>/` is a pointer to `skill/`, never a copy; two copies drift the way the generators did (`skills.md`).
- **Assuming the haxelib packager takes folders.** `semantic-release-haxelib` zips the class path plus named files only. See `packaging.md` before promising that Haxe users get the docs.

## Finish

1. Run `npx @cubicecho/agent-docs llms` and `npx @cubicecho/agent-docs check` from the package root, and fix until both pass. In a repo that only reads (an audit), use `llms --stdout` instead of `llms`.
2. Check the package's real contents (`npm pack --dry-run --ignore-scripts`, or open the built zip).
3. Report what was added, what ships, which checks run in CI, and anything left undone, with the reason.
