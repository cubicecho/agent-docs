# Install and wire up

Add `@cubicecho/agent-docs` as a dev dependency, then give the package three npm scripts: `llms` writes `llms.txt`, `prepack` runs it on every pack and publish so the file never goes stale, and `docs:check` checks the rest of the agent docs standard.

```sh
npm i -D @cubicecho/agent-docs
```

```json
{
  "scripts": {
    "llms": "agent-docs llms",
    "docs:check": "agent-docs check",
    "prepack": "npm run build && agent-docs llms"
  },
  "files": ["dist", "llms.txt", "_agents/docs"]
}
```

Both commands work on the current folder, so run them from the package root. Node 22.12 or later; the one runtime dependency is `oxc-parser`, which reads TypeScript.

## What it needs

- A manifest with a name and a description: `package.json`, `haxelib.json`, `pyproject.toml` (`[project]`) or Home Assistant's `manifest.json`, read in that order. `title` and `summary` in `_agents/llms.json` replace them.
- Pages in `_agents/docs/`, each a `# Title` line followed by a one-paragraph summary. See [the CLI page](cli.md#llms) for how they are listed.
- For TypeScript, nothing more: when `src/` holds `.ts` files, every `package.json` `exports` entry is indexed from its doc comments.

## First run

```sh
npx agent-docs llms
npx agent-docs check
```

Don't commit `llms.txt`: add `/llms.txt` (and `/_agents/docs/exports/`, written when the index is too big for llms.txt) to `.gitignore`. `check` fails a package that packs llms.txt but lets git track it. Then add both commands to CI, as [the CI page](ci.md) shows.

A package installed straight from its repo, with nothing that packs it (a HACS integration, a git dependency), is the exception: commit llms.txt there and run `agent-docs llms --check` in CI.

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
