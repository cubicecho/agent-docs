# CI

Run `llms --check` and `check` wherever the repo already runs its checks, and check what `npm pack` would ship after the build.

```yaml
- run: npm ci
- name: Agent docs
  run: |
    npx agent-docs llms --check
    npx agent-docs check
- run: npm run build
- name: The package ships the agent docs
  run: |
    npm pack --dry-run --ignore-scripts 2>&1 | tee pack.log
    grep -q ' llms.txt$' pack.log && grep -q '_agents/docs/' pack.log
```

`--ignore-scripts` keeps `prepack` from building a second time. In a matrix workflow, run the docs checks in one leg: they don't depend on the Node version.

## Moving off a copied scripts/llms-txt.mjs

1. Delete `scripts/llms-txt.mjs` (and `scripts/check-agent-docs.mjs`).
2. Point the scripts at the command: `"llms": "agent-docs llms"`, `"llms:check": "agent-docs llms --check"`, `"docs:check": "agent-docs check"`.
3. Take the generator out of `build`: `"build": "tsc -p tsconfig.build.json"`. A build that rewrites llms.txt makes a later `--check` pass every time.
4. Replace a `git diff --exit-code -- llms.txt` step after the build with `npm run llms:check` before it.
5. Add `"_agents/docs"` to `files`, run `npm run llms`, and commit the new llms.txt: it now has a section per `exports` entry.

## Monorepos

Run both commands in each published package's folder (`npm run docs:check --workspaces`), and `agent-docs check` once at the root for the repo-level rules.
