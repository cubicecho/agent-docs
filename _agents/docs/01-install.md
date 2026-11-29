# Install and wire up

Add `@cubicecho/agent-docs` as a dev dependency, then give the package three npm scripts: `llms` writes `llms.txt`, `llms:check` fails when it is stale, and `docs:check` checks the rest of the agent docs standard.

```sh
npm i -D @cubicecho/agent-docs
```

```json
{
  "scripts": {
    "llms": "agent-docs llms",
    "llms:check": "agent-docs llms --check",
    "docs:check": "agent-docs check"
  },
  "files": ["dist", "llms.txt", "_agents/docs"]
}
```

Both commands work on the current folder, so run them from the package root. Node 22 or later; no other runtime dependencies.

## What it needs

- A manifest with a name and a description: `package.json`, `haxelib.json`, `pyproject.toml` (`[project]`) or Home Assistant's `manifest.json`, read in that order. `title` and `summary` in `_agents/llms.json` replace them.
- Pages in `_agents/docs/`, each a `# Title` line followed by a one-paragraph summary. See [the CLI page](cli.md#llms) for how they are listed.
- For TypeScript, nothing more: when `src/` holds `.ts` files, every `package.json` `exports` entry is indexed from its doc comments.

## First run

```sh
npx agent-docs llms
npx agent-docs check
```

Commit `llms.txt` (and `_agents/docs/exports/` when it is generated). Then add the two checks to CI, as [the CI page](ci.md) shows.

## From code

The same work is exported as functions, for a build script or a test:

```ts
import { checkAgentDocs, findStaleFiles, planLlms, writeLlms } from '@cubicecho/agent-docs';

const root = process.cwd();
const plan = planLlms({ root });
const stale = findStaleFiles(root, plan);
if (stale.length > 0) {
  writeLlms(root, plan);
}
const { problems } = checkAgentDocs(root);
```

`planLlms` throws an `AgentDocsError` whose `problems` holds one line per problem; `checkAgentDocs` returns them instead.
