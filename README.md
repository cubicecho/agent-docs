<!-- AI agents: read llms.txt and _agents/docs/ for the full, version-matched API. -->
# @cubicecho/agent-docs

Generates and checks the docs a package ships for AI coding agents. `agent-docs llms` writes `llms.txt` from the
pages in `_agents/docs/` and, for a TypeScript package, from the doc comments behind every `package.json`
`exports` entry. `agent-docs check` holds the README, AGENTS.md, links, page sizes and package contents to the
agent docs standard. Both exit 1 with one line per problem, so CI can run them as they are.

It exists because every repo had its own copy of the generator, and the copies had drifted: some indexed only
`src/index.ts` and missed subpath entries such as `./mdns`, and all of them cut a summary short at "e.g.". One
package, one set of fixes.

## Install

```sh
npm i -D @cubicecho/agent-docs
```

Node 22.12 or later. One runtime dependency, `oxc-parser`, which reads TypeScript.

## Quick start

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

```sh
echo /llms.txt >> .gitignore   # prepack writes it on every publish, so git doesn't track it
npm run llms                   # in CI: fails on a page without a title or summary
npm run docs:check             # in CI: fails when the docs fall short of the standard
```

## The agent skill

How to apply the standard, for an agent, is the `agent-docs` skill in
[`skill/`](https://github.com/cubicecho/agent-docs/tree/main/skill): `SKILL.md`, which routes, and one file
per job (README and pages, llms.txt, packaging per ecosystem, CI, shipping a skill of your own, auditing a
repo). It ships in the package, so `node_modules/@cubicecho/agent-docs/skill/` always matches the installed
version. Put the directory wherever your agent reads skills and keep it whole, because the files link each
other by relative path.

## Documentation

- [llms.txt](https://cdn.jsdelivr.net/npm/@cubicecho/agent-docs/llms.txt), the index of everything below, as the latest release ships it
- [Install and wire up](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/01-install.md)
- [The agent-docs command](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/cli.md)
- [`_agents/llms.json`](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/config.md)
- [What check enforces](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/checks.md)
- [CI](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/ci.md)
- [Common mistakes](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/common-mistakes.md)
- [The skill](https://github.com/cubicecho/agent-docs/blob/main/skill/SKILL.md)
- [Changelog](https://github.com/cubicecho/agent-docs/blob/main/CHANGELOG.md)

## License

[MIT](https://github.com/cubicecho/agent-docs/blob/main/LICENSE)
