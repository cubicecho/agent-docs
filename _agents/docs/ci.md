# CI

Generate `llms.txt` at pack time instead of committing it, run `llms` and `check` wherever the repo already runs its checks, and check what `npm pack` would ship after the build.

## npm

`prepack` writes llms.txt before every `npm pack` and `npm publish`, semantic-release's included, so the published copy always matches the pages and the source. Git doesn't track it.

```json
"scripts": {
  "llms": "agent-docs llms",
  "docs:check": "agent-docs check",
  "prepack": "npm run build && agent-docs llms"
}
```

```gitignore
/llms.txt
/_agents/docs/exports/
```

```yaml
- run: npm ci
- run: npm run build
- name: Agent docs
  run: |
    npx agent-docs llms
    npx agent-docs check
- name: The package ships the agent docs
  run: |
    npm pack --dry-run --ignore-scripts 2>&1 | tee pack.log
    grep -q ' llms.txt$' pack.log && grep -q '_agents/docs/' pack.log
```

Running `llms` in CI fails on a page without a title or summary paragraph, and leaves an llms.txt whose links `check` then follows. `--ignore-scripts` keeps `prepack` from building a second time. In a matrix workflow, run the docs steps in one leg: they don't depend on the Node version.

## haxelib

`semantic-release-haxelib` zips the files on disk in its prepare step, so llms.txt must be written by a plugin listed before it. `@semantic-release/exec` runs its `prepareCmd` in that same step, in plugin order:

```json
"plugins": [
  "@semantic-release/commit-analyzer",
  "@semantic-release/release-notes-generator",
  ["@semantic-release/exec", { "prepareCmd": "npx -y @cubicecho/agent-docs llms" }],
  ["semantic-release-haxelib", { "additionalFiles": ["llms.txt", "_agents/docs/01-install.md"] }]
]
```

Add `@semantic-release/exec` to the release job's dependencies, and run `npx -y @cubicecho/agent-docs llms` then `check` in CI as for npm. A package on both registries keeps the npm `prepack` as well.

## Installed from git

A package with nothing that packs it, such as a HACS integration or a git dependency, ships the repo itself. There, commit llms.txt and fail CI when it is stale:

```yaml
- run: npx -y @cubicecho/agent-docs llms --check
- run: npx -y @cubicecho/agent-docs check
```

## Moving off a committed llms.txt

1. Delete any copied `scripts/llms-txt.mjs` and `scripts/check-agent-docs.mjs`.
2. Set the scripts above, and drop `llms:check` and any `git diff --exit-code -- llms.txt` step.
3. Add `"_agents/docs"` and `"llms.txt"` to `files`.
4. Add `/llms.txt` to `.gitignore`, then `git rm --cached llms.txt` in the same commit.
5. Point the README's llms.txt link at the published copy: `https://cdn.jsdelivr.net/npm/<package>/llms.txt`.

## Monorepos

Run both commands in each published package's folder (`npm run docs:check --workspaces`), give each package its own `prepack`, and run `agent-docs check` once at the root for the repo-level rules.
