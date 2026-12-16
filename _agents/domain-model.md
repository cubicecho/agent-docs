# Domain model

What `@cubicecho/agent-docs` is made of: its concepts, who may change them, and what always holds.
This file lives at `_agents/domain-model.md` and describes the code **as it is on this branch**.
Proposed changes go in the pull request that makes them; the commit that makes a change true writes
it in here. Code is named as a path from the repo root or as `path::Symbol`, never by a bare name,
so tools can follow each reference to the code.

## Purpose

Generates and checks the docs a package ships for AI coding agents. Goals, users and non-goals are
in [vision.md](vision.md); where the code is, in [map.md](map.md).

## Flow

```mermaid
flowchart LR
  pages[docs pages] --> plan[planLlms]
  comments[doc comments in src/] --> plan
  manifest[package.json exports] --> plan
  config[_agents/llms.json] --> plan
  plan --> files[llms.txt and generated export pages]
  repo[pages, package.json, skills] --> check[checkAgentDocs]
  check --> problems[problems, one line each]
```

Two use cases. `llms` works out an `LlmsPlan` with `planLlms`, then `writeLlms` writes it — or
`llms --check` compares it with disk via `findStaleFiles`, and `llms --stdout` prints it without
writing. `check` reads the package and returns problems, changing nothing. The dependencies point
one way: `src/cli/` and `src/bin.ts` know about `src/llms/`, `src/check/` and `src/core/`;
`src/llms/` knows about `src/exports/`, `src/markdown/` and `src/core/`; `src/check/` knows about
`src/markdown/` and `src/core/`; `src/exports/` and `src/markdown/` know only about `src/core/`;
`src/core/` knows about none of them.

## Actors

Who can change things, and through what.

| Actor | Is | Reaches the system through | May change |
|---|---|---|---|
| The maintainer | the person working on this repo | editing files in the repo | everything they own: the pages, the doc comments, `exports`, the config, these notes |
| `agent-docs llms` | the generating command | `src/cli/run.ts::runLlms`, run in a package root | only the generated paths: `llms.txt` and the generated export pages, plus deleting the obsolete ones |
| `agent-docs check` | the checking command | `src/cli/run.ts::runCheck`, run in a package root | nothing: it reads and reports |
| CI | GitHub Actions on every push and pull request | `.github/workflows/ci.yml`, running the built `dist/bin.js` | nothing |
| npm `prepack` and semantic-release | the publishing pipelines | `prepack` in package.json; `.github/workflows/release.yml` | write `llms.txt` at pack time; publish the tarball |
| An AI coding agent in a consuming repo | the reader of the shipped docs | the package in `node_modules`: `llms.txt`, the pages, the skill | nothing in this package |

## Lifecycles

One per concept whose state changes over time.

### llms.txt

```mermaid
stateDiagram-v2
  [*] --> Missing
  Missing --> Fresh: agent-docs llms or prepack writes it
  Fresh --> Stale: a page or a doc comment changes
  Stale --> Fresh: agent-docs llms or prepack rewrites it
```

"Stale" is defined by one function: `src/llms/sync.ts::findStaleFiles` — the file is missing, or it
differs from what the plan would write. `llms --check` fails on a stale file with the command that
regenerates it.

### Generated export page

```mermaid
stateDiagram-v2
  [*] --> Generated: the index is over llmsLimitKb, so planLlms places it in pages
  Generated --> Obsolete: an exports entry goes away, or the index fits inline again
  Obsolete --> [*]: writeLlms deletes it
```

A page under `<docs folder>/exports/` that opens with the generated marker (`src/consts.ts::GENERATED_MARKER`)
is the previous run's own; `planLlms` lists the ones this run no longer generates as `obsolete`, and
`writeLlms` deletes them. A hand-written file placed there stops `llms` with a problem naming it.

## Invariants

What always holds, and the code that enforces it, in the EARS shapes (`modeling.md`).

| Invariant | Enforced by |
|---|---|
| The export index shall throw rather than drop an export it can't trace. | `src/exports/export-index.ts::buildExportIndex`, and `src/llms/plan.ts::exportIndexFor` for an entry point whose source is missing |
| If a listed page has no `# Title` line or no summary paragraph, the system shall fail rather than list it. | `src/markdown/page.ts::describePage` |
| llms.txt shall stay within `llmsLimitKb`: when it would not, the export index shall move to generated export pages, and if it still would not, `llms` shall fail. | `src/llms/plan.ts::planLlms` |
| The `llms` command shall write nothing when run with `--check` or `--stdout`. | `src/cli/run.ts::runLlms` |
| The `check` command shall change nothing. | `src/check/check-agent-docs.ts::checkAgentDocs` |
| A packed package shall keep git from tracking llms.txt. | `src/check/check-agent-docs.ts::generationProblems`, via `src/check/generation.ts::tracksLlms` |

## Glossary

Grouped by area, in the order a newcomer meets them. The definition, up to `Owner:`, reads without
code; everything about the code comes after `Owner:`.

### Inputs

#### Docs folder

The folder of agent-facing pages a package ships, `_agents/docs/` by default; the config's `docsDir`
replaces it. Owner: `src/defaults.ts::LAYOUT_DEFAULTS` (`docsDir`); read through
`src/core/config.ts::loadLlmsConfig`.

#### Docs page

One markdown file in the docs folder covering one task or concept. It opens with a `# Title` line and
one plain summary paragraph, and both become its entry in llms.txt. Owner:
`src/markdown/page.ts::describePage`.

#### Package manifest

The parts of package.json both commands read: name, description, `files`, `exports`, `engines.node`,
peer dependencies and scripts. Owner: `src/core/package-manifest.ts::PackageManifest`, read by
`readPackageManifest`.

#### Entry point

One `exports` entry of the manifest, traced back to the source file it is built from; without an
`exports` field, `src/index.ts` is the one entry point when it exists. Owner:
`src/exports/entry-points.ts::EntryPoint`, traced by `findEntryPoints`.

#### Doc comment

A `/** … */` block directly above a declaration; the paragraphs before its first tag are the
declaration's summary. Owner: `src/exports/doc-blocks.ts::DocBlock`; summarized by
`src/exports/summary.ts::summarize`.

#### Export index

What each entry point exports: every name with the first sentence of its doc comment, re-exports
followed to the declaration that documents them, and re-exports from other packages listed as
documented there. Owner: `src/exports/export-index.ts::EntryIndex`, built by `buildExportIndex`.

### Generation

#### llms.txt

The generated index of everything a package ships for agents: the docs pages first, then one section
per entry point. Never edited by hand; regenerated at every pack. Owner:
`src/consts.ts::LLMS_FILE`; written by `src/llms/sync.ts::writeLlms`.

#### Plan

Everything one `llms` run would write, worked out before anything is written: the files, the
obsolete export pages, where the export index went, and the exports with no doc comment. Owner:
`src/llms/plan.ts::LlmsPlan`, worked out by `planLlms`.

#### Export placement

Where the export index went: no index (no TypeScript source, or `"exports": false` in the config),
inline (`##` sections inside llms.txt), or pages (generated pages under the docs folder). Owner:
`src/llms/plan.ts::ExportPlacement`.

#### Generated export page

A page under `<docs folder>/exports/` holding one entry point's index when the inline form would not
fit, or one part of it when the page itself would not fit. Owner: planned by
`src/llms/plan.ts::planLlms`, deleted when obsolete by `src/llms/sync.ts::writeLlms`.

#### Stale

A generated file that is missing or differs from what the plan would write; `llms --check` fails on
it. Owner: `src/llms/sync.ts::findStaleFiles`.

#### Identity

The title and one-line summary at the top of llms.txt, from the config or the first manifest that
has them: package.json, haxelib.json, pyproject.toml, or Home Assistant's manifest.json. Owner:
`src/llms/identity.ts::packageIdentity`.

### Checking

#### Check

The agent docs standard applied to a package: twelve rules over the pages, the links, the README,
the package contents and the skills, reported one line per problem. Owner:
`src/check/check-agent-docs.ts::checkAgentDocs`; the rules are written up in
`_agents/docs/checks.md`.

#### Problem

One line that names a file and says what to change. Both commands report exactly these and exit 1,
which is what lets CI run them as they are. Owner: `src/core/errors.ts::AgentDocsError`.

#### Retired word

A word the domain model's `## Retired words` table stops docs from using; check fails any prose that
uses it, skipping code spans and fences. Owner: `src/check/retired-words.ts::retiredWordProblems`.

#### Skill

A folder opening with `SKILL.md` that a client loads: the package ships `skill/`, and clients load
in-repo skills from `.claude/skills/<name>/` or `.agents/skills/<name>/`. Owner:
`src/check/skills.ts::findSkills`; the format is checked by `skillProblems`.

#### Generated on pack

The requirement that a package which packs writes llms.txt when it is packed — npm's `prepack`, or a
semantic-release step before the haxelib plugin — and keeps it out of git. Owner:
`src/check/generation.ts::npmGeneratesLlms` and `releaseGeneratesLlms`.

### Configuration

#### Config

The optional `_agents/llms.json` both commands read: the title, the summary, section headings, extra
markdown, the docs folder, and whether the export index is on. Owner:
`src/core/config.ts::LlmsConfig`, read by `loadLlmsConfig`; the path is `src/consts.ts::CONFIG_FILE`.

#### Limits

The size rules both commands hold the docs to: the largest page, the line count past which a page
needs a contents list, and the largest llms.txt. Owner: `src/defaults.ts::LIMIT_DEFAULTS`.

#### Layout

The folder names the agent docs standard and the cubicecho build use: the docs folder, the shipped
skill's folder, the build output, the source folder, and the format folders a dual build adds. Owner:
`src/defaults.ts::LAYOUT_DEFAULTS`.

### Internals

#### Module reading

Parsing a TypeScript file with oxc-parser into its exported declarations, export statements and
imports, with the doc comments attached. Owner: `src/exports/module-source.ts::parseModule`.

#### Markdown walking

The order pages are listed in: every `.md` under the folder, sorted by path, so a `01-` prefix sets a
page's place. Owner: `src/core/files.ts::markdownFiles`.

#### GitHub anchors

The heading-anchor scheme links resolve by: a link with `#anchor` fails when no heading produces
that anchor. Owner: `src/markdown/anchors.ts::headings`.

## Explain test

A package keeps its agent-facing docs in its docs folder, one task or concept per docs page, and its
API in the doc comments behind each entry point of the package manifest. `planLlms` works out a Plan
from the pages, the entry points and the export index, and `writeLlms` writes the plan to llms.txt —
or, when the index would push llms.txt past its limit, to generated export pages under the docs
folder, deleting the obsolete ones. `llms --check` reports every stale file; `llms --stdout` prints
the plan without writing. `checkAgentDocs` reads the package — pages, links, README, package
contents, skills — and reports a Problem per broken rule, changing nothing. The optional config
overrides the title, the sections, the docs folder and the export index; the limits say how large a
page and llms.txt may be.