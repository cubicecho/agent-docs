# llms.txt

The format, where it lives, and how to generate it. Spec: llmstxt.org, v2.1 (November 2026). The version history is in the spec repo's changelog, linked from `references/sources.md`. If what you remember of the spec disagrees (an `## Optional` section, no versions), check that changelog rather than going by memory.

## Format

In this order:

1. `# Name`: the only required element.
2. `> One-line summary.`
3. Optional `Base URL: https://…/`, which relative links resolve against. Without it, they resolve against where the file was fetched from, which is right for a copy inside a package.
4. Optional detail: paragraphs, lists or code. `###` and deeper headings are allowed here; `#` and `##` are reserved.
5. Zero or more `##` sections. Each one may open with a short summary, then has a list of `- [Link text](url): note`.

**There is no "Optional" section any more.** v2.1 dropped it, so templates from 2024 that end with `## Optional` are out of date. Use ordinary headings.

`llms-full.txt` (all pages joined into one file) is a common convention but not part of the spec. Add it only when an agent is expected to fetch one URL from a site. Inside a package, the individual pages are better.

## Where it lives

- At the package root, beside the manifest, linking to `_agents/docs/…` with relative paths. Generated when the package is packed and gitignored (`ci.md`), and listed in what ships (`packaging.md`). The README links the published copy, `https://cdn.jsdelivr.net/npm/<pkg>/llms.txt`, because GitHub doesn't have it.
- In a repo installed straight from git (HACS), committed instead, with `llms --check` in CI.
- For a site or an app, also served at `/llms.txt` (or `/docs/llms.txt`) with a `Base URL` line.
- In a monorepo, one per published package.

The research is mixed on whether crawlers fetch it, so its value is as the index an agent reads once it has been pointed at the package. Don't sell it as discovery.

## Generating it

**Use `@cubicecho/agent-docs` (a dev dependency, `ci.md`). Never write or edit the file by hand:** a hand-kept index drifts from the pages, and the next `prepack` overwrites it anyway. Run it from the package root:

```sh
npx agent-docs llms            # write llms.txt (prepack runs this)
npx agent-docs llms --check    # only where llms.txt is committed: fail if missing or stale
npx agent-docs llms --stdout   # print it, write nothing (audits)
npx agent-docs llms --base-url https://org.github.io/pkg/   # for a hosted copy
```

In short, it writes the manifest's name and description, one link per page (its `# H1` and first paragraph), each docs subfolder as its own section, and for TypeScript one `## Exports: <import path>` section per `package.json` `exports` entry from the doc comments. What it reads, the order and the edge cases are on the tool's [command page](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/cli.md#llms); the overrides (`title`, `summary`, `sections`, `extra`, `docsDir`, `exports`) are on its [`_agents/llms.json` page](https://github.com/cubicecho/agent-docs/blob/main/_agents/docs/config.md).

What to decide yourself:

- **Page order and sections.** Prefix file names (`01-install.md`) and use subfolders; name a subfolder's section in `sections` when its folder name reads badly.
- **The title of a dual package.** The first manifest found wins (`package.json` before `haxelib.json`), so set `title` to name both: `"dropecho.ds (haxelib) / @dropecho/ds (npm)"`.
- **Links that aren't pages:** a Pages site, HTML reference, the shipped skill. Put them in `extra` as a `## Elsewhere` section; `check` follows the relative ones.
- **A build that doesn't mirror `src/`.** Set `"exports": false` and document the API in pages instead.
- **Size.** It keeps `llms.txt` an index under 25 KB by moving the export index to generated pages in `_agents/docs/exports/`; gitignore that folder too. A package still over 25 KB after that has too many pages listed for one index: merge pages or split the package.

Drop lines like "full prose is in README.md" once the pages exist, and point at the pages instead.

### Undocumented exports

An export without a doc comment is listed by name only, and `llms` prints `no doc comment on …` without failing. Each one is a gap in what agents see. Write the comment (the language skill says how); treat a long list of them as its own item in an audit.
