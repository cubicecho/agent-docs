# Layout: README, AGENTS.md and `_agents/docs/`

What goes in each file and how to write it. `SKILL.md`'s table says who each is for and what ships.

## Contents

- [README.md](#readmemd)
- [AGENTS.md](#agentsmd)
- [`_agents/docs/` pages](#_agentsdocs-pages)
- [common-mistakes.md](#common-mistakesmd)
- [Writing for agents](#writing-for-agents)
- [Monorepos](#monorepos)
- [Existing docs to move](#existing-docs-to-move)

## README.md

Written for a person deciding whether to use the library and getting it running once.

1. The hidden pointer line, first (`SKILL.md`, "The minimum").
2. Name and one paragraph: what it does and why it exists.
3. Install, one line per registry it ships to (`npm i @org/pkg`, `haxelib install pkg`).
4. One quick start: a complete snippet with imports that runs as written.
5. "Documentation": absolute links to `llms.txt` (the published copy, `https://cdn.jsdelivr.net/npm/<pkg>/llms.txt`), the `_agents/docs/` pages and `skill/` on GitHub, the human `docs/` or site if there is one, and the changelog.
6. License.

Keep out of it:
- API tables, option lists and edge cases. They go in `_agents/docs/` (or human `docs/`), so each fact has one home.
- Anything planned that is written as if it exists ("coming soon", roadmap items mixed into the feature list). Agents treat it as real API. Keep plans in a section headed "Roadmap" or in issues.
- Common-mistake lists and do/don't rules written for models.

These stay out at any size. A README over about 15 KB is also a "slim the README" item: move the reference material out, then link to it. Design rationale splits three ways: a short "why" paragraph stays here, how the library behaves goes to pages, and the history of decisions goes to the changelog or `_agents/`.

## AGENTS.md

For an agent changing the repo. Short beats complete: a 2026 study found long context files cost more and helped less. Aim for under about 150 lines.

1. Commands first, with flags: install, build, test, lint, the docs scripts.
2. Stack and the versions that matter.
3. Layout: one line per top-level folder, or per key file in a small package. Say what each holds, without symbol names, since lists of exports go stale.
4. Boundaries in three tiers: **Always** (run the checks, update `_agents/docs/` and `skill/` with an API change), **Ask first** (new dependencies, public API changes), **Never** (edit generated files by hand, write the version in prose).
5. Pointers: `_agents/domain-model.md` and the other `_agents/` notes, and the skills the repo follows.

`CLAUDE.md` is a symlink to `AGENTS.md`, or a file with a line `@AGENTS.md` (first, by convention) and any Claude-only notes. Claude Code reads only `CLAUDE.md` when both exist, so a separate copy hides `AGENTS.md`. A `CLAUDE.md` that only *links* to AGENTS.md (`See [AGENTS.md](./AGENTS.md)`) also hides it, because a link is not followed the way an `@` import is. Copilot, Cursor, Codex and Gemini read `AGENTS.md`, nearest file wins, so a monorepo package may have its own.

## `_agents/docs/` pages

For an agent writing code that uses the library, usually reading the copy in `node_modules` or the haxelib install.

- **One task or concept per page,** with a file name that says which (`sessions.md`, `custom-resolvers.md`, not `guide2.md`). Prefix numbers set the order in `llms.txt` (`01-install.md`); a subfolder becomes its own llms.txt section.
- **`# Title` then one plain paragraph** saying what the page covers. `agent-docs llms` uses both as the index entry, and fails without them.
- **Complete, copy-pasteable snippets**: imports included, real names, one default way. Show the alternative only with the condition for it ("for cookie sessions, also…").
- **Version notes where the API differs from what a model would guess,** such as a renamed export, a changed default or a removed target. Write "Since 2.0, `Set` hashes by identity", never "currently" or "recently".
- **Under 25 KB a page;** over 100 lines, a contents list linking each `##` (`agent-docs check` enforces both).
- **Stable headings.** Other pages and `llms.txt` link to them by anchor, so a rename is a link fix everywhere; `check` catches the ones missed.

Typical pages for a library: `01-install.md` (setup and the minimal wiring), one page per main concept or integration, `common-mistakes.md`, and, when it applies, `migrating.md` from the previous major version.

**API reference.** For TypeScript, `agent-docs llms` writes the export index itself: one section per `package.json` `exports` entry, each export with the first sentence of its doc comment, moved to generated pages in `_agents/docs/exports/` when it is too big for llms.txt. Don't hand-write a list of exports. When fuller generated reference is wanted (or for another language), it goes in `_agents/docs/api/` only when it is **markdown, committed, and regenerated with a `--check` in CI** (for TypeScript, TypeDoc with typedoc-plugin-markdown). Then `llms.txt` indexes it like any other page and the package ships it. HTML reference (dox, plain TypeDoc) is for people: build it in CI for the Pages site, don't commit it, and link it from `llms.txt` with `"extra"` in `_agents/llms.json`. For an agent in the package, the doc comments in the shipped source or `.d.ts` are the API reference.

## common-mistakes.md

Every library has this page, and it is often the most useful one. Each entry is the mistake, what happens, and the fix in a snippet. This example only shows the format:

~~~markdown
## Passing `req.headers` as `headers`

better-auth finds no session and no error is raised, because Node's `IncomingHttpHeaders` is not a `Headers`.

```ts
import { fromNodeHeaders } from 'better-auth/node';
headers: () => fromNodeHeaders(req.headers),
```
~~~

Take the entries from evidence: types that are easy to cast around, defaults that surprise, tests that pin a fix, issues and support questions, and names a model would guess wrong. Don't pad it with generic advice.

## Writing for agents

- Assume a capable reader who knows the language and the ecosystem. Explain what is particular to this library.
- Use one term per concept, the same as in the code and `_agents/domain-model.md`. When the domain model retires a word, list it in its `## Retired words` table (`coding-standards` skill, `assets/domain-model-template.md`): `agent-docs check` then fails any doc, page, note or skill file whose prose still uses it, naming the word to write instead.
- Use absolute statements a reader can act on. "Call `init()` once, before any other call" beats "it's generally best to initialise early".
- No dates or "new in this release" in the prose. The changelog has history.

## Monorepos

Each published package has its own README, `_agents/docs/` and `llms.txt` beside its own `package.json`. A root `llms.txt` is optional. When there is one, it is a short hand-written pointer (an H1, a summary, and one link per package's `llms.txt`), because only a package's own folder ships and the tool indexes one package at a time. A root `llms.txt` that repeats the API is deleted once the package pages exist.

## Existing docs to move

- **A hand-written `llms.txt` or a long README holding the API:** split its content into `_agents/docs/` pages first, then generate `llms.txt` from them. Never keep both.
- **One-concept guides already in `docs/`** (how-tos, references): move them to `_agents/docs/` and link them from the README. People read them on GitHub just as well, and each fact keeps one home. `docs/` keeps only material that is for people alone: a tutorial site, design essays, images. When the repo's AGENTS.md names `docs/` as the home, the move is an "Ask first" item.
- **A consumer skill kept somewhere else** (a skills server only, a `.claude/skills/` copy): move its text into `skill/` and leave a pointer (`skills.md`).
