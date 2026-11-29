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

Node 22 or later. No runtime dependencies.

## Quick start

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

```sh
npm run llms        # write llms.txt, then commit it
npm run llms:check  # in CI: fails when llms.txt is stale
npm run docs:check  # in CI: fails when the docs fall short of the standard
```

## Documentation

- [llms.txt](https://github.com/cubicecho/agent-docs/blob/main/llms.txt), the index of everything below
- [Install and wire up](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/01-install.md)
- [The agent-docs command](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/cli.md)
- [`_agents/llms.json`](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/config.md)
- [What check enforces](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/checks.md)
- [CI](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/ci.md)
- [Common mistakes](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/common-mistakes.md)
- [Changelog](https://github.com/cubicecho/agent-docs/blob/main/CHANGELOG.md)

## License

[MIT](https://github.com/cubicecho/agent-docs/blob/main/LICENSE)
