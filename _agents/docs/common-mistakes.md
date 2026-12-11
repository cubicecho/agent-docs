# Common mistakes

The mistakes that make `llms` or `check` fail, or let a stale index through, each with its fix.

## Committing llms.txt in a package that is packed

The committed copy drifts from the pages between releases, and a `git diff` after a regenerating build passes every time. Generate it in `prepack` and keep it out of git:

```json
"prepack": "npm run build && agent-docs llms"
```

```gitignore
/llms.txt
```

Only a package installed straight from its repo commits llms.txt and runs `llms --check`.

## Editing llms.txt or a generated export page by hand

The next `llms` run, and every `prepack`, overwrites it. Change the page in `_agents/docs/` or the doc comment in `src/`, then rerun `agent-docs llms`. A hand-written page placed in `_agents/docs/exports/` stops `llms` with "was written by hand"; move it to another folder.

## A blank line between a doc comment and its declaration

The comment is then read as the file's own comment, not the declaration's, and the export is listed with no summary. Keep the comment directly above the declaration; a `// biome-ignore` line between them is fine.

```ts
/** Fetches a URL and parses its body as JSON. */
export async function fetchJson(url: string): Promise<unknown> { ... }
```

## An export form the index can't read

`export = x`, `export as namespace X` and `export import X = …` name nothing the index can list, so they stop `llms` with the file and line. Write a declaration or an `export { … } from` list.

## An exports entry with no matching source

`exports["./x"]` pointing at `./dist/x.js` needs `src/x.ts`. A `dist/esm/` or `dist/cjs/` folder is left out when `src/` has none. For a package whose build doesn't mirror `src/`, set `"exports": false` in `_agents/llms.json`.

## Leaving the docs out of the package

`files: ["dist"]` ships neither llms.txt nor the pages, so an agent in `node_modules` gets nothing. List both, never all of `_agents`:

```json
"files": ["dist", "llms.txt", "_agents/docs"]
```

## CLAUDE.md that links to AGENTS.md

Claude Code reads only CLAUDE.md when both exist and does not follow a link. Make it a symlink (`ln -s AGENTS.md CLAUDE.md`) or a file whose first line is `@AGENTS.md`.

## Relative links in the README

npm and haxelib render the README away from the repo, so `[docs](_agents/docs/cli.md)` breaks there. Use the absolute GitHub URL in the README; relative links belong in `_agents/docs/` and llms.txt.
