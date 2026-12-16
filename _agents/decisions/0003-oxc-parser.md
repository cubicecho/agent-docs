---
status: accepted
date: 2026-12-11
decision-makers: Benjamin Van Treese (vantreeseba), repo owner
---

# TypeScript is read with oxc-parser, the one pinned runtime dependency

## Context and Problem Statement

The export index first read source with regexes and a hand-written comment, string and
regex-literal scanner, which assumed formatter-shaped code at the start of each line: destructuring
exports were missed, `export declare const` was not a value, and a file that didn't parse was
silently misread (commit 31537c1). oxc-parser gives a real syntax tree, so every name a
destructuring export binds is listed and a file that doesn't parse stops `llms` with its line. It
cost Node 22.12 — oxc-parser needs it — and the package's one runtime dependency, pinned to an
exact version.

## Considered Options

| Option | Why not |
|---|---|
| oxc-parser, pinned to an exact version | Chosen |
| The hand-written regex scanner it replaced | Assumed formatter-shaped code and silently misread what it couldn't parse |

## Decision Outcome

Chosen option: "oxc-parser", because a real syntax tree makes the index correct on code that isn't
formatted one way, and its failure mode — stop with the file and line — matches the throwing-index
decision ([0001 — The export index throws rather than dropping an export it can't
trace](0001-throwing-export-index.md)). The pin keeps the reader's behavior stable between
releases, and AGENTS.md makes adding any further runtime dependency an "Ask first" item.

### Consequences

* Good, because the index lists what the compiler sees, and the dependency stays one, pinned.
* Bad, because Node 22.12 or later is required, and an oxc-parser upgrade can change what the index lists — the tests in `tests/exports/` and, where the sibling repos exist, `tests/smoke/` catch a change in what is listed.
* Revisit if oxc-parser's parse behavior or its Node floor changes the docs consumers rely on.