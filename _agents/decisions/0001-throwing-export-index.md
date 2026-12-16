---
status: accepted
date: 2026-11-29
decision-makers: Benjamin Van Treese (vantreeseba), repo owner
---

# The export index throws rather than dropping an export it can't trace

## Context and Problem Statement

The package replaced five repos' own copies of the generator, and the copies had drifted: some
indexed only `src/index.ts`, so subpath entries such as `./mdns` never reached llms.txt, and every
copy cut a summary short (commit 260b310). A generated index that quietly drops what it can't read
is exactly the failure the package exists to replace, so from the first commit the reader throws:
an `exports` entry whose source is missing, a re-export that can't be traced, or an `export`
statement it can't read each stop `llms` with one line naming the file. AGENTS.md keeps the rule as
a standing one: "Keep the TypeScript reader throwing on what it can't read: an index that quietly
drops an export is the bug this package replaced."

## Considered Options

| Option | Why not |
|---|---|
| The index throws on what it can't trace | Chosen |
| A lenient index that skips what it can't read and lists the rest | Reintroduces the bug the package replaced: a dropped entry is invisible until an agent fails to find it |

## Decision Outcome

Chosen option: "The index throws", because an index a consumer trusts is worth more than one that
always succeeds: `src/exports/entry-points.ts::findEntryPoints` reports every entry whose source is
missing, `src/exports/export-index.ts::buildExportIndex` throws on any module or statement it can't
read, and `src/llms/plan.ts::planLlms` refuses to write a partial index.

### Consequences

* Good, because a silently dropped export — the bug the old scripts had — can never ship again, and the failure names the file and the fix.
* Bad, because unusual but valid TypeScript (such as `export =`) stops `llms` until it is rewritten as a declaration or an `export { … } from` list.
* Revisit if a repo legitimately cannot satisfy the reader and has no way to mark the exception; `"exports": false` in `_agents/llms.json` exists for builds that don't mirror `src/`.