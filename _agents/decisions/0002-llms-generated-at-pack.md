---
status: accepted
date: 2026-11-29
decision-makers: Benjamin Van Treese (vantreeseba), repo owner
---

# llms.txt is generated at pack time, never committed

## Context and Problem Statement

A committed llms.txt drifts from the pages between releases: a `git diff` after a regenerating build
passes every time, and a publish can ship a stale index (commit 0139013; the same mistake is the
first entry in `_agents/docs/common-mistakes.md`). The package therefore generates the index when
the package is packed — npm's `prepack` for npm packages, an `@semantic-release/exec` `prepareCmd`
listed before the haxelib plugin for haxelib — and keeps it out of git.

## Considered Options

| Option | Why not |
|---|---|
| Generate at pack time (`prepack`, or a release step) and gitignore llms.txt | Chosen |
| Commit llms.txt and check its freshness in CI (`llms --check`) | The committed copy drifts from the pages between releases; that is the bug this replaced |

## Decision Outcome

Chosen option: "Generate at pack time", because the copy that ships is then always the copy the
pages and doc comments produce. Check rule 10 enforces it: a package that packs must write llms.txt
when it is packed, and git must ignore and not track it
(`src/check/check-agent-docs.ts::generationProblems`).

### Consequences

* Good, because a publish can never ship a stale index, and the repo carries no generated file to keep in sync.
* Bad, because a package installed straight from its repo — a HACS integration, for one — has no prepack to run: it commits llms.txt and runs `llms --check` in CI instead, the documented exception.
* Revisit if an ecosystem starts packing without a lifecycle hook that could run the generator.