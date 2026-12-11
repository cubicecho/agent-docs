# CI checks

What keeps agent docs true after the day they're written. Each check below fails the build. A docs rule nothing checks is one that goes stale.

## Contents

- [The tool](#the-tool)
- [Where to run it](#where-to-run-it)
- [Moving a repo onto it](#moving-a-repo-onto-it)
- [Package contents](#package-contents)
- [Snippets](#snippets)
- [Shared workflows](#shared-workflows)

## The tool

**Add `@cubicecho/agent-docs` as a dev dependency and run it from npm scripts:** `npm i -D @cubicecho/agent-docs`. It needs Node 22.12 or later. Without a `package.json` (a Python HA integration, a haxelib-only library), run it with `npx -y @cubicecho/agent-docs`; it reads `haxelib.json`, `pyproject.toml` or `manifest.json` instead.

| Command | Fails when |
|---|---|
| `agent-docs llms` | a page has no H1 or summary, an export can't be read, or llms.txt would pass 25 KB. It writes the file, which is gitignored |
| `agent-docs llms --check` | only in a repo that commits llms.txt (HACS, git installs): it is missing or differs from what would be generated |
| `agent-docs check` | any of its twelve rules is broken. They are listed one per line, with the reason for each, on the tool's [checks page](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/checks.md): page size and contents lists, links, the README pointer, CLAUDE.md, `.agents/`, `files`, the license, the haxelib file list, generated on pack, retired words, skills |

The scripts, `.gitignore` lines and the workflow steps for npm, haxelib and git-installed repos are on the tool's [CI page](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/ci.md). Copy them from there rather than from memory. The short form:

```json
"llms": "agent-docs llms",
"docs:check": "agent-docs check",
"prepack": "npm run build && agent-docs llms"
```

```gitignore
/llms.txt
/_agents/docs/exports/
```

Keep `prepack` building first when it built before (`npm run build && …`).

## Where to run it

Run `llms` then `docs:check` after the build, wherever the repo already runs its checks (the CI check step, a pre-commit hook, the repo's own `npm run check`). Running `llms` in CI fails on a bad page and gives `check` an llms.txt whose links it follows. Don't add a separate workflow when one exists. In a matrix workflow (several Node versions or OSes), run them in one leg or a separate job, because they don't depend on the runtime.

- **haxelib:** `semantic-release-haxelib` zips in its prepare step, so `["@semantic-release/exec", { "prepareCmd": "npx -y @cubicecho/agent-docs llms" }]` goes in `plugins` *before* it, with `@semantic-release/exec` in the release dependencies. A dual npm + haxelib package also keeps the npm `prepack`.
- **Installed from git** (HACS, git dependencies): nothing packs the repo, so commit llms.txt and run `agent-docs llms --check` instead of `llms`.
- **Monorepos:** the dev dependency once at the root, the scripts in each package, `npm run docs:check --workspaces`, and `agent-docs check` once at the root for the repo-level rules.

## Moving a repo onto it

- **A copied generator** (`scripts/llms-txt.mjs`, `scripts/check-agent-docs.mjs`): delete it and its scripts, add the package, run `llms`, and review the diff. New `## Exports: …/subpath` sections and longer summaries are expected: those are the fixes the copies lacked.
- **A committed llms.txt:** drop `llms:check` and any `git diff --exit-code -- llms.txt` step, add the `prepack` and the `.gitignore` lines, `git rm --cached llms.txt` in the same commit, and point the README's llms.txt link at `https://cdn.jsdelivr.net/npm/<pkg>/llms.txt`.
- **A new rule failing on old docs:** fix them in the same change when it's a handful. When it's a backlog across many files, fix it in its own commit first, so the commit that adds the check is green.

## Package contents

Add a CI step after the build and `llms`:

- npm: `npm pack --dry-run --ignore-scripts 2>&1 | tee pack.log`, then `grep -q ' llms.txt$' pack.log && grep -q '_agents/docs/' pack.log` (and `grep -q 'skill/SKILL.md' pack.log` when it ships a skill). `--ignore-scripts` keeps `prepare`/`prepack` from running again; the steps before it already made `dist/` and llms.txt.
- haxelib: `check`'s `additionalFiles` rule is the gate. The zip only exists in a release run.

## Snippets

A snippet that no longer compiles is worse than none, because an agent copies it exactly.

- TypeScript: keep each page's main snippet as a real file under `_agents/docs/examples/`, and quote it in the page. Type-check them with their own config, because the build config's `rootDir: src` rejects files outside `src`. Write a `tsconfig.examples.json` that extends the base config, sets `noEmit: true`, has no `rootDir`, includes `_agents/docs/examples`, and imports the package by its published name (via `paths`, or a self-reference through `exports`). Then run `tsc -p tsconfig.examples.json` in the check step.
- Haxe: example `.hx` files compiled (and run on one target) in CI; the page quotes them. For a Haxe library also on npm, add `.mjs` examples run with Node against the built `dist/`.
- A quoted snippet can drift from its file. Mark the quote with `<!-- example: _agents/docs/examples/x.hx -->` above the fence and add a CI step that compares the two, or keep the page's snippet short and link to the file.
- Python: doctest-style examples run by pytest.

Start a new coverage check (doc comments on every export, snippet extraction) as a warning, then make it fail once the backlog is cleared. A check that fails on day one gets turned off.

## Shared workflows

Where an org has a shared CI workflow (dropecho's `haxe-ci.yml` in its `.github` repo), add a step there once, behind an input that defaults on: `npx -y @cubicecho/agent-docs llms && npx -y @cubicecho/agent-docs check`. The shared release workflow (or each repo's `.releaserc.json`) gets the `@semantic-release/exec` step above. That way each library gets the checks by updating one line, with nothing to vendor. Check the workflow's `node-version` first: the tool needs 22.12 or later, and dropecho's pins 16, so bump it in the same change.
