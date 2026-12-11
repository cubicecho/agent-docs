# Shipping a skill with the package

When a library's use is a workflow, not just an API (wiring a server, migrating between majors, choosing between components), the package can ship a skill beside its pages. It lives in `skill/`, ships in the package so it matches the installed version, and agents working in the repo itself load the same text through a pointer.

## Contents

- [Pages or a skill](#pages-or-a-skill)
- [The layout](#the-layout)
- [The pointer](#the-pointer)
- [Writing it](#writing-it)
- [Shipping and checking it](#shipping-and-checking-it)
- [On a skills server](#on-a-skills-server)

## Pages or a skill

Pages come first; most libraries need no skill. A page is one task or concept, read when an agent is pointed at it. A skill is worth adding when:

- the work spans several pages in a fixed order (boot, then the database, then auth), and an agent should be routed through it by task;
- there are decisions to make before the code (which entry point, which archetype), with the rule for each;
- the library is used by several of your own repos, so an agent should load it whenever one of them is touched.

A skill never holds the reference: it links to the pages and llms.txt for what each function takes, and says how the pieces are wired and why. Then the facts have one home and the skill stays short.

## The layout

```text
skill/
  SKILL.md            frontmatter, then a task → file table and the rules
  <topic>.md          one file per job SKILL.md routes to
.claude/skills/<name>/SKILL.md   pointer, for agents working in this repo
```

`skill/` sits at the repo root, beside `_agents/`, not inside it: it is for consumers and it ships, and `_agents/` is for contributors and never ships whole. One skill per package. When the pages already are the skill (cubeui, whose `_agents/llms.json` sets `"docsDir": "skill"`), the two folders are one.

## The pointer

`.claude/skills/<name>/SKILL.md` holds frontmatter and a short list of links into `skill/`, and nothing else. A second copy of the text drifts, as the copied llms.txt generators did. `AGENTS.md` says to edit the skill in `skill/`, never in `.claude/`.

```markdown
---
name: <name>
description: Router to the <name> skill, whose text lives in skill/. Read before <the work it covers>.
---

# <name>

**The skill is [skill/SKILL.md](../../../skill/SKILL.md). Read that, and the topic files its table routes to.**
This file is a pointer, so that the text a consumer reads and the text an agent reads in this repo are the
same files rather than two copies that drift.

- [skill/<topic>.md](../../../skill/<topic>.md): what it covers
```

Use `.agents/skills/<name>/` instead, or as well, for a client that reads that folder; it is the one dot-folder `check` allows.

## Writing it

- **Frontmatter:** `name` in lower-case letters, digits and single hyphens (the Agent Skills format), the same in `skill/SKILL.md` and the pointer, and the pointer's folder named the same. `description` says what it covers and when to load it, naming the APIs, files and tasks a search would use. A skills server ranks on it, so it may run long.
- **`SKILL.md` routes.** A table of task → file, the few rules every task needs, the gotchas, and how to finish. The detail is in the topic files.
- **Relative links between the skill's files,** so the folder works wherever it is copied. Links out of the folder (to `_agents/docs/`, to the README) break on a skills server that holds only the folder: make those absolute GitHub URLs, or say where the page is in the installed package (`node_modules/<pkg>/_agents/docs/`).
- **Each file under 25 KB,** so a skills server and file tools hand it over whole. Over about 100 lines, open with a contents list.
- **The same writing rules as pages** (`layout.md`, "Writing for agents"): one term per concept, absolute statements, no dates.
- **Tests:** keep eval cases in `skill/evals/<case>/` (`prompt.md`, `case.yaml`, `graders/`) and trigger queries in `skill/evals/triggers.json`, and leave them out of the package (`"!skill/evals"` in `files`). An eval prompt that names a path on your machine is fine in the repo and wrong in a published tarball.

## Shipping and checking it

- `package.json` `files` lists `skill`; `agent-docs check` fails a published package that leaves it out.
- `check` also reads every `SKILL.md` in `skill/`, `.claude/skills/*/` and `.agents/skills/*/`: frontmatter with a valid `name` and a `description`, an in-repo skill's name matching its folder, each skill file within 25 KB, every relative link resolving, and no retired words. It reports the skills it counted.
- Link the skill from llms.txt with `"extra"` in `_agents/llms.json` (`## Skill` and one link to `skill/SKILL.md`), and from the README's Documentation section with an absolute URL. A short README section saying it ships in the package and to copy the folder whole helps people who want it in their own agent.

## On a skills server

A skills server copy is the same folder, not a rewrite. Link the server's skill to the repo's `skill/` folder on the main branch (a person sets the link up once), then pull it after each release with the server's sync. Edit only the repo: a linked skill refuses edits on the server, and an unlinked copy drifts.
