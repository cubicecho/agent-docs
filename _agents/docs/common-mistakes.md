# Common mistakes

The mistakes that make `llms` or `check` fail, or let a stale index through, each with its fix.

## Checking llms.txt after a build that regenerates it

`llms --check` then compares the file with itself and always passes. Run it before the build, and keep the generator out of `build` and `prepack`.

```json
"build": "tsc -p tsconfig.build.json",
"llms:check": "agent-docs llms --check"
```

## Editing llms.txt or a generated export page by hand

The next `llms` run overwrites it, and `llms --check` fails until then. Change the page in `_agents/docs/` or the doc comment in `src/`, then rerun `agent-docs llms`. A hand-written page placed in `_agents/docs/exports/` stops `llms` with "was written by hand"; move it to another folder.

## A blank line between a doc comment and its declaration

The comment is then read as the file's own comment, not the declaration's, and the export is listed with no summary. Keep the comment directly above the declaration; a `// biome-ignore` line between them is fine.

```ts
/** Fetches a URL and parses its body as JSON. */
export async function fetchJson(url: string): Promise<unknown> { ... }
```

## An export form the index can't read

`export = x` and other forms outside declarations, `export { … }` lists and `export *` stop `llms` with the file and line. Write a declaration or an `export { … } from` list.

## An exports entry with no matching source

`exports["./x"]` pointing at `./dist/x.js` needs `src/x.ts`. For a package whose build doesn't mirror `src/`, set `"exports": false` in `_agents/llms.json`.

## Leaving the docs out of the package

`files: ["dist"]` ships neither llms.txt nor the pages, so an agent in `node_modules` gets nothing. List both, never all of `_agents`:

```json
"files": ["dist", "llms.txt", "_agents/docs"]
```

## CLAUDE.md that links to AGENTS.md

Claude Code reads only CLAUDE.md when both exist and does not follow a link. Make it a symlink (`ln -s AGENTS.md CLAUDE.md`) or a file whose first line is `@AGENTS.md`.

## Relative links in the README

npm and haxelib render the README away from the repo, so `[docs](_agents/docs/cli.md)` breaks there. Use the absolute GitHub URL in the README; relative links belong in `_agents/docs/` and llms.txt.
