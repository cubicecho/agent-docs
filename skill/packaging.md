# Packaging: making the agent docs ship

An agent using a library reads the installed copy, so the docs count only if they are in it. Each section below is one ecosystem. Always verify by looking at what was actually built, not at the config.

## Contents

- [npm](#npm)
- [npm monorepos](#npm-monorepos)
- [haxelib (and haxelib + npm, the dropecho pattern)](#haxelib-and-haxelib--npm-the-dropecho-pattern)
- [Apps and services (Docker, sites)](#apps-and-services-docker-sites)
- [Home Assistant integrations (HACS)](#home-assistant-integrations-hacs)
- [context7.json](#context7json)

## npm

`files` in `package.json` lists `llms.txt`, `_agents/docs` and, if the package ships a skill, `skill`. Never list `_agents` whole, because plans and the domain model would ship. `agent-docs check` enforces all three.

```json
"files": ["dist", "llms.txt", "_agents/docs", "skill"]
```

- `llms.txt` isn't in git: `"prepack": "npm run build && agent-docs llms"` writes it before npm builds the tarball, and `.gitignore` holds `/llms.txt` (`ci.md`).
- README, LICENSE and package.json ship whatever `files` says.
- Verify: `npm pack --dry-run --ignore-scripts` lists `llms.txt`, each `_agents/docs/*.md` and the `skill/` files. `check` reads the `files` entries; the dry run shows the result.
- A private package (`"private": true`) skips this.
- When a script must ship (a `prepare` step npm runs in the installed tree), list that file (`"scripts/prepare.mjs"`), never all of `scripts/`, or every dev script ships too.
- TSDoc survives into `.d.ts` only when `removeComments` is off. Keep it off, since editors and agents read those comments.

## npm monorepos

Each published workspace package has its own `files`, `llms.txt`, `_agents/docs/` and LICENSE (npm takes the license from the package folder, not the repo root). A root-level `llms.txt` never ships, because the root is not published.

- Add `@cubicecho/agent-docs` once at the root. Each package's `package.json` has its own `llms`, `docs:check` and `prepack` scripts, which run with the package folder as the working directory. Run them for all packages with `npm run docs:check --workspaces`, and gitignore each package's `llms.txt` (`packages/*/llms.txt`).
- Also run `agent-docs check` once at the root. It sees a private workspace root (`private: true` with `workspaces`) and checks only the repo-level rules (links, CLAUDE.md, `.agents/`, retired words, skills). That is where those problems show up.
- **A package whose manifest is generated at build time** (a private repo whose build writes `dist-worker/package.json`): keep its `_agents/docs/`, `llms.txt` and README source in a committed folder, have the build copy them into the output, and run the checker on the build output in CI.
- In `context7.json`, list each package's folder: `"folders": ["packages/a/_agents/docs", "packages/b/_agents/docs"]`.

## haxelib (and haxelib + npm, the dropecho pattern)

`semantic-release-haxelib` builds the zip from the `classPath` in `haxelib.json`, plus `haxelib.json`, `README.md`, `CHANGELOG.md` and `LICENSE.md` (that exact name), plus each path in the plugin's `additionalFiles` option.

- **`additionalFiles` takes files, not folders:** each entry is streamed as one file, so a directory entry is wrong. List every page:
  ```json
  ["semantic-release-haxelib", {
    "haxelibPublish": true,
    "additionalFiles": ["llms.txt", "_agents/docs/01-install.md", "_agents/docs/common-mistakes.md"]
  }]
  ```
  **llms.txt must exist when the plugin zips**, in its prepare step. List `["@semantic-release/exec", { "prepareCmd": "npx -y @cubicecho/agent-docs llms" }]` before `semantic-release-haxelib` in `plugins`, gitignore `/llms.txt`, and `agent-docs check` accepts a clone without it.

  Keep that list in step with the folder. The plugin **silently skips a listed path that doesn't exist**, so a renamed page just drops out of the zip. `agent-docs check` catches both directions: a page missing from the list, and a listed path that doesn't exist. A plugin change to accept a folder or glob would remove the list; that change belongs in the plugin's own repo.
- No `LICENSE.md` means no license text in the zip, whatever `haxelib.json` says.
- The npm side of a dual package follows the npm section above. The two registries must ship the same docs.
- Verify: `check` covers the list. A real zip only exists in a release run, because the plugin's `prepare` rewrites `haxelib.json`, so don't try to build it in a PR.
- Doc comments in the class path ship inside the zip, so Haxe users get them in their editor. dox HTML goes to the human Pages site (`layout.md`, "API reference").
- **Title for a dual package.** `agent-docs llms` takes the first manifest's name, which is the npm one. Set both names in `_agents/llms.json`: `{"title": "dropecho.ds (haxelib) / @dropecho/ds (npm)"}`.
- JS snippets for the npm half: `.mjs` files under `_agents/docs/examples/` run with Node against the built `dist/` in CI (`ci.md`).

## Apps and services (Docker, sites)

Nothing is installed by a consumer, so the docs ship by being served:

- `llms.txt` (with `--base-url`, which writes the `Base URL:` line) and the `_agents/docs/` pages are published with the app's Pages site, or served by the app at `/llms.txt` and `/_agents/docs/…`.
- The pages describe the app's API surface for agents: GraphQL or MCP operations, auth, limits and errors. They don't describe its internals, which belong in AGENTS.md.
- A Jekyll Pages site ignores `_` folders. Add `include: ["_agents"]` to `_config.yml`, or publish with `.nojekyll`.

## Home Assistant integrations (HACS)

HACS installs `custom_components/<domain>/` only, so docs outside it don't reach the user's machine.

- The repo's `_agents/docs/` documents the integration's entities, services, attributes and config flow for agents writing automations. `llms.txt` at the repo root is the index, and agents read it from GitHub (absolute links via `--base-url` set to the raw GitHub URL). Nothing packs the repo, so this is the one case where llms.txt is committed and CI runs `llms --check`.
- `agent-docs` reads the integration's `manifest.json` for the name; it needs Node in CI (`npx -y @cubicecho/agent-docs`), not a `package.json`.
- `manifest.json` `documentation` points at the README. That's for people.

## context7.json

Optional, at the repo root, for libraries that Context7 should index.

```json
{
  "$schema": "https://context7.com/schema/context7.json",
  "projectTitle": "@org/pkg",
  "description": "One sentence, under 500 characters.",
  "folders": ["_agents/docs"],
  "excludeFolders": ["dist", "node_modules", "coverage"],
  "excludeFiles": ["README.md", "CHANGELOG.md"],
  "rules": ["One rule a consumer must follow, from common-mistakes.md."],
  "previousVersions": []
}
```

- `folders` points at `_agents/docs` so Context7 indexes the consumer pages, not contributor notes. `excludeFiles` drops the README, because the pages hold the same facts in a form meant for agents.
- `rules` are for consumers: the few lines from `common-mistakes.md` that matter most. Several existing files list contributor facts there (test runner, lint tool, export lists). Check each against the code. Drop the stale ones, move the true ones to AGENTS.md, and leave only consumer rules. Set `folders` to `["_agents/docs"]`, because an empty list means "everything".
